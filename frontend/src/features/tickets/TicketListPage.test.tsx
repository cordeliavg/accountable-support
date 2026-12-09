import { screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { agents, contacts, organizations, ticket } from "../../test/fixtures";
import { mockApi, renderAt } from "../../test/render";
import { TicketListPage } from "./TicketListPage";

const tickets = [
  ticket(),
  ticket({
    number: 1002,
    subject: "Till won't open",
    priority: "Urgent",
    status: "New",
    contact: { id: 10, name: "Ines Moreau", email: "ines.moreau@bluebirdbakery.example" },
    organization: { id: 1, name: "Bluebird Bakery" },
    assignee: null,
  }),
];

function setup(path = "/tickets", extra: Parameters<typeof mockApi>[0] = {}) {
  const calls = mockApi({
    "GET /api/tickets": () => tickets,
    "GET /api/agents": () => agents,
    "GET /api/organizations": () => organizations,
    "GET /api/contacts": () => contacts,
    ...extra,
  });
  const view = renderAt(path, <TicketListPage />);
  const ticketCalls = () => calls.filter((c) => c.method === "GET" && c.url.pathname === "/api/tickets");
  return { calls, ticketCalls, ...view };
}

describe("ticket list", () => {
  beforeEach(() => vi.useRealTimers());
  afterEach(() => vi.unstubAllGlobals());

  it("lists tickets with their customer, priority, status and assignee", async () => {
    setup();
    const row = (await screen.findByText("Till won't open")).closest("tr")!;
    expect(within(row).getByText("1002")).toBeInTheDocument();
    expect(within(row).getByText("Ines Moreau")).toBeInTheDocument();
    expect(within(row).getByText("Bluebird Bakery")).toBeInTheDocument();
    expect(within(row).getByText("Urgent")).toBeInTheDocument();
    expect(within(row).getByText("New")).toBeInTheDocument();
    expect(within(row).getByText("Unassigned")).toBeInTheDocument();
    expect(screen.getByText("2 tickets")).toBeInTheDocument();
  });

  it("searches after typing stops", async () => {
    const user = userEvent.setup();
    const { ticketCalls, router } = setup();
    await screen.findByText("Till won't open");
    await user.type(screen.getByRole("searchbox", { name: "Search tickets" }), "bakery");
    await waitFor(() => expect(ticketCalls().at(-1)!.url.searchParams.get("q")).toBe("bakery"));
    expect(router.state.location.search).toBe("?q=bakery");
  });

  it("filters by status and priority, several at once", async () => {
    const user = userEvent.setup();
    const { ticketCalls } = setup();
    await screen.findByText("Till won't open");
    await user.click(screen.getByRole("button", { name: "Open" }));
    await user.click(screen.getByRole("button", { name: "New" }));
    await user.click(screen.getByRole("button", { name: "Urgent" }));
    await waitFor(() => {
      const params = ticketCalls().at(-1)!.url.searchParams;
      expect(params.getAll("status")).toEqual(["Open", "New"]);
      expect(params.getAll("priority")).toEqual(["Urgent"]);
    });
    expect(screen.getByRole("button", { name: "Open" })).toHaveAttribute("aria-pressed", "true");
  });

  it("filters by organization and assignee", async () => {
    const user = userEvent.setup();
    const { ticketCalls } = setup();
    await screen.findByRole("option", { name: "Lantern Hotels" });
    await user.selectOptions(screen.getByRole("combobox", { name: "Organization" }), "Lantern Hotels");
    await user.selectOptions(screen.getByRole("combobox", { name: "Assignee" }), "Unassigned");
    await waitFor(() => {
      const params = ticketCalls().at(-1)!.url.searchParams;
      expect(params.get("organization_id")).toBe("2");
      expect(params.get("assignee")).toBe("unassigned");
    });
  });

  it("reads filters from the address, and clears them", async () => {
    const user = userEvent.setup();
    const { ticketCalls } = setup("/tickets?status=Solved&q=wifi");
    await screen.findByText("Till won't open");
    const first = ticketCalls()[0].url.searchParams;
    expect(first.get("status")).toBe("Solved");
    expect(first.get("q")).toBe("wifi");
    expect(screen.getByText("2 tickets match")).toBeInTheDocument();

    await user.click(screen.getByRole("button", { name: "Clear filters" }));
    await waitFor(() => expect(ticketCalls().at(-1)!.url.search).toBe("?sort=created_at&order=desc"));
  });

  it("sorts by a column, then flips the order", async () => {
    const user = userEvent.setup();
    const { ticketCalls } = setup();
    await screen.findByText("Till won't open");
    const header = screen.getByRole("columnheader", { name: /Subject/ });
    expect(header).toHaveAttribute("aria-sort", "none");

    await user.click(within(header).getByRole("button"));
    await waitFor(() => expect(header).toHaveAttribute("aria-sort", "ascending"));
    expect(ticketCalls().at(-1)!.url.searchParams.get("sort")).toBe("subject");

    await user.click(within(header).getByRole("button"));
    await waitFor(() => expect(header).toHaveAttribute("aria-sort", "descending"));
    expect(ticketCalls().at(-1)!.url.searchParams.get("order")).toBe("desc");
  });

  it("says when nothing matches", async () => {
    setup("/tickets?q=nothing", { "GET /api/tickets": () => [] });
    expect(await screen.findByText("No tickets match")).toBeInTheDocument();
  });

  it("offers to try again when the list can't load", async () => {
    setup("/tickets", { "GET /api/tickets": () => new Response("{}", { status: 500 }) });
    expect(await screen.findByText("Tickets couldn't be loaded")).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Try again" })).toBeInTheDocument();
  });
});

describe("adding a ticket", () => {
  afterEach(() => vi.unstubAllGlobals());

  it("asks for the customer, subject and message before saving", async () => {
    const user = userEvent.setup();
    const { calls } = setup();
    await user.click(await screen.findByRole("button", { name: "New ticket" }));
    const dialog = screen.getByRole("dialog", { name: "New ticket" });
    await user.click(within(dialog).getByRole("button", { name: "Add ticket" }));
    expect(within(dialog).getByText("Choose who raised the ticket.")).toBeInTheDocument();
    expect(within(dialog).getByText("Add a subject.")).toBeInTheDocument();
    expect(within(dialog).getByText("Add the customer's message.")).toBeInTheDocument();
    expect(calls.some((c) => c.method === "POST")).toBe(false);
  });

  it("saves the ticket and shows it was added", async () => {
    const user = userEvent.setup();
    const created = ticket({
      number: 1151,
      subject: "Printer jammed",
      contact: { id: 10, name: "Ines Moreau", email: "x@y.example" },
    });
    const { calls } = setup("/tickets", { "POST /api/tickets": () => created });

    await user.click(await screen.findByRole("button", { name: "New ticket" }));
    const dialog = screen.getByRole("dialog", { name: "New ticket" });
    await within(dialog).findByRole("option", { name: "Ines Moreau, Founder" });
    await user.selectOptions(within(dialog).getByRole("combobox", { name: "Customer" }), "Ines Moreau, Founder");
    await user.type(within(dialog).getByRole("textbox", { name: "Subject" }), "Printer jammed");
    await user.selectOptions(within(dialog).getByRole("combobox", { name: "Priority" }), "High");
    await user.selectOptions(within(dialog).getByRole("combobox", { name: "Assignee" }), "Sofia Marin");
    await user.type(within(dialog).getByRole("textbox", { name: "Customer's message" }), "Paper stuck again.");
    await user.click(within(dialog).getByRole("button", { name: "Add ticket" }));

    expect(await screen.findByRole("status")).toHaveTextContent("Ticket #1151 added for Ines Moreau.");
    expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
    expect(calls.find((c) => c.method === "POST")!.body).toEqual({
      contact_id: 10,
      subject: "Printer jammed",
      priority: "High",
      assignee_id: 2,
      message: "Paper stuck again.",
    });
    // The list is fetched again so the new ticket shows.
    await waitFor(() =>
      expect(calls.filter((c) => c.url.pathname === "/api/tickets" && c.method === "GET").length).toBeGreaterThan(1),
    );
  });

  it("shows why saving failed", async () => {
    const user = userEvent.setup();
    setup("/tickets", {
      "POST /api/tickets": () =>
        new Response(JSON.stringify({ detail: "Choose a customer from the list" }), { status: 422 }),
    });
    await user.click(await screen.findByRole("button", { name: "New ticket" }));
    const dialog = screen.getByRole("dialog");
    await within(dialog).findByRole("option", { name: "Ines Moreau, Founder" });
    await user.selectOptions(within(dialog).getByRole("combobox", { name: "Customer" }), "Ines Moreau, Founder");
    await user.type(within(dialog).getByRole("textbox", { name: "Subject" }), "Test");
    await user.type(within(dialog).getByRole("textbox", { name: "Customer's message" }), "Test");
    await user.click(within(dialog).getByRole("button", { name: "Add ticket" }));
    expect(await within(dialog).findByRole("alert")).toHaveTextContent("Choose a customer from the list");
  });

  it("closes with Escape", async () => {
    const user = userEvent.setup();
    setup();
    await user.click(await screen.findByRole("button", { name: "New ticket" }));
    await user.keyboard("{Escape}");
    expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
  });
});
