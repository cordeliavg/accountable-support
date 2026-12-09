import { screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, it, vi } from "vitest";

import type { TimelineEvent } from "../../api/ticketDetail";
import type { TicketSummary } from "../../api/types";
import { agents, ticket } from "../../test/fixtures";
import { mockApi, renderAt } from "../../test/render";
import type { TicketSection } from "./sections";
import { TicketDetailPage } from "./TicketDetailPage";

const elena = { id: 11, name: "Elena Petrova", type: "contact" as const };
const riley = { id: 1, name: "Riley Brooks", type: "agent" as const };

function event(overrides: Partial<TimelineEvent>): TimelineEvent {
  return {
    id: 1,
    kind: "customer_message",
    created_at: "2026-12-08T09:00:00Z",
    author: elena,
    body: null,
    old_value: null,
    new_value: null,
    ...overrides,
  };
}

const events: TimelineEvent[] = [
  event({ id: 1, body: "No free slots show on the booking page." }),
  event({ id: 2, kind: "assignee_change", author: riley, old_value: "Unassigned", new_value: "Riley Brooks" }),
  event({ id: 3, kind: "note", author: riley, body: "Probably the calendar sync." }),
  event({ id: 4, kind: "reply", author: riley, body: "We're looking into it." }),
  event({ id: 5, kind: "status_change", author: riley, old_value: "New", new_value: "Waiting on customer" }),
  event({ id: 6, body: "Thanks, still broken this morning." }),
];

function setup(current: TicketSummary = ticket(), sections: TicketSection[] = []) {
  let state = current;
  const calls = mockApi({
    "GET /api/tickets/1001": () => state,
    "GET /api/tickets/1001/timeline": () => events,
    "GET /api/agents": () => agents,
    "POST /api/tickets/1001/replies": () => (state = { ...state, status: "Waiting on customer" }),
    "POST /api/tickets/1001/notes": () => state,
    "POST /api/tickets/1001/customer-messages": () => (state = { ...state, status: "Open" }),
    "PATCH /api/tickets/1001": (_url, init) => {
      const { assignee_id, ...change } = JSON.parse(String(init?.body));
      const assignee = assignee_id === undefined ? state.assignee : (agents.find((a) => a.id === assignee_id) ?? null);
      return (state = { ...state, ...change, assignee });
    },
  });
  renderAt("/tickets/1001", <TicketDetailPage sections={sections} />, "/tickets/:number");
  const posted = (path: string) => calls.filter((c) => c.method !== "GET" && c.url.pathname === path);
  return { calls, posted };
}

describe("ticket detail", () => {
  afterEach(() => vi.unstubAllGlobals());

  it("shows the ticket and its conversation, oldest first", async () => {
    setup();
    expect(await screen.findByRole("heading", { name: "Booking page shows no free slots" })).toBeInTheDocument();
    expect(screen.getByText("#1001")).toBeInTheDocument();

    const items = within(await screen.findByRole("list", { name: "Conversation" })).getAllByRole("listitem");
    expect(items.map((i) => i.dataset.kind)).toEqual([
      "customer_message",
      "assignee_change",
      "note",
      "reply",
      "status_change",
      "customer_message",
    ]);
    expect(within(items[0]).getByText("Opened the ticket")).toBeInTheDocument();
    expect(items[1]).toHaveTextContent("Riley Brooks took the ticket");
    expect(within(items[2]).getByRole("article", { name: "Internal note from Riley Brooks" })).toBeInTheDocument();
    expect(within(items[2]).getByText("Only the team sees this")).toBeInTheDocument();
    expect(within(items[3]).getByText("Reply")).toBeInTheDocument();
    expect(items[4]).toHaveTextContent("Riley Brooks changed the status from New to Waiting on customer");
    expect(within(items[5]).getByText("Customer")).toBeInTheDocument();
  });

  it("shows the customer and when the ticket was answered and solved", async () => {
    setup();
    const side = await screen.findByRole("complementary", { name: "Ticket details" });
    expect(within(side).getByText("Lantern Hotels")).toBeInTheDocument();
    expect(within(side).getByRole("link", { name: "elena.petrova@lanternhotels.example" })).toBeInTheDocument();
    expect(within(side).getByText("First answered").nextElementSibling).toHaveTextContent("8 Dec 2026");
    expect(within(side).getByText("Solved", { selector: "dt" }).nextElementSibling).toHaveTextContent("Not yet");
  });

  it("sends a reply and sets the status to waiting on customer", async () => {
    const user = userEvent.setup();
    const { posted } = setup();
    await user.type(await screen.findByLabelText("Reply to Elena Petrova"), "  The sync is fixed.  ");
    expect(screen.getByLabelText("Then set status to")).toHaveValue("Waiting on customer");
    await user.click(screen.getByRole("button", { name: "Send reply" }));

    await waitFor(() => expect(posted("/api/tickets/1001/replies")).toHaveLength(1));
    expect(posted("/api/tickets/1001/replies")[0].body).toEqual({
      body: "The sync is fixed.",
      status: "Waiting on customer",
    });
    await waitFor(() => expect(screen.getByLabelText("Reply to Elena Petrova")).toHaveValue(""));
  });

  it("asks for something to send", async () => {
    const user = userEvent.setup();
    const { posted } = setup();
    await user.click(await screen.findByRole("button", { name: "Send reply" }));
    expect(screen.getByText("Write something first.")).toBeInTheDocument();
    expect(posted("/api/tickets/1001/replies")).toHaveLength(0);
  });

  it("adds an internal note without changing the status", async () => {
    const user = userEvent.setup();
    const { posted } = setup();
    await user.click(await screen.findByRole("button", { name: "Internal note" }));
    expect(screen.queryByLabelText("Then set status to")).not.toBeInTheDocument();
    await user.type(screen.getByLabelText("Note for the team"), "Called the hotel.");
    await user.click(screen.getByRole("button", { name: "Add note" }));
    await waitFor(() => expect(posted("/api/tickets/1001/notes")[0]?.body).toEqual({ body: "Called the hotel." }));
  });

  it("asks who is writing on an unassigned ticket", async () => {
    const user = userEvent.setup();
    const { posted } = setup(ticket({ assignee: null, status: "New" }));
    await user.click(await screen.findByRole("button", { name: "Internal note" }));
    await user.type(screen.getByLabelText("Note for the team"), "Taking this one.");
    await user.click(screen.getByRole("button", { name: "Add note" }));
    expect(posted("/api/tickets/1001/notes")).toHaveLength(0);

    await user.selectOptions(screen.getByLabelText("Written by"), "Sofia Marin");
    await user.click(screen.getByRole("button", { name: "Add note" }));
    await waitFor(() =>
      expect(posted("/api/tickets/1001/notes")[0]?.body).toEqual({ body: "Taking this one.", agent_id: 2 }),
    );
  });

  it("records the customer's answer and reopens the ticket", async () => {
    const user = userEvent.setup();
    const { posted } = setup(ticket({ status: "Waiting on customer" }));
    await user.click(await screen.findByRole("button", { name: "Customer's answer" }));
    expect(screen.queryByLabelText("Written by")).not.toBeInTheDocument();
    await user.type(screen.getByLabelText("Elena Petrova's answer"), "Still broken.");
    expect(screen.getByLabelText("Then set status to")).toHaveValue("Open");
    await user.click(screen.getByRole("button", { name: "Add answer" }));
    await waitFor(() =>
      expect(posted("/api/tickets/1001/customer-messages")[0]?.body).toEqual({ body: "Still broken.", status: "Open" }),
    );
  });

  it("changes the status, priority and assignee", async () => {
    const user = userEvent.setup();
    const { posted } = setup();
    await screen.findByRole("heading", { name: "Booking page shows no free slots" });
    await user.selectOptions(screen.getByLabelText("Status"), "Solved");
    await waitFor(() => expect(screen.getByLabelText("Status")).not.toBeDisabled());
    await user.selectOptions(screen.getByLabelText("Priority"), "Urgent");
    await waitFor(() => expect(screen.getByLabelText("Priority")).not.toBeDisabled());
    await user.selectOptions(screen.getByLabelText("Assignee"), "Unassigned");

    await waitFor(() => expect(posted("/api/tickets/1001")).toHaveLength(3));
    expect(posted("/api/tickets/1001").map((c) => c.body)).toEqual([
      { status: "Solved" },
      { priority: "Urgent" },
      { assignee_id: null },
    ]);
    await waitFor(() => expect(screen.getByLabelText("Assignee")).toHaveValue(""));
  });

  it("says when there's no such ticket", async () => {
    mockApi({});
    renderAt("/tickets/99", <TicketDetailPage sections={[]} />, "/tickets/:number");
    expect(await screen.findByRole("heading", { name: "There's no ticket 99" })).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "All tickets" })).toHaveAttribute("href", "/tickets");
  });

  it("shows what other features add to the page", async () => {
    setup(ticket(), [
      { id: "sla", placement: "header", order: 1, Component: () => <span>Reply due in 2 hr</span> },
      {
        id: "article",
        placement: "sidebar",
        order: 1,
        title: "Help article",
        Component: ({ ticket: t }) => <p>Linked to #{t.number}</p>,
      },
      { id: "extra", placement: "main", order: 1, Component: () => <section aria-label="Extra">More</section> },
    ]);
    expect(await screen.findByText("Reply due in 2 hr")).toBeInTheDocument();
    const article = screen.getByRole("region", { name: "Help article" });
    expect(within(article).getByText("Linked to #1001")).toBeInTheDocument();
    expect(screen.getByRole("region", { name: "Extra" })).toBeInTheDocument();
  });
});
