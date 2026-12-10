import { screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import type { TicketSummary } from "../../api/types";
import { agents, contacts, organizations, sla, ticket } from "../../test/fixtures";
import { mockApi, renderAt } from "../../test/render";
import { TicketListPage } from "../tickets/TicketListPage";
import { TicketDetailPage } from "../ticket-detail/TicketDetailPage";
import slaSections from "./ticket-sections";

// The fixture ticket was created 8 Dec 09:00; "now" is 9 Dec 08:00, an hour before its 1 day solve target.
const NOW = new Date("2026-12-09T08:00:00Z");

const onTrack = ticket();
const late = ticket({
  number: 1002,
  subject: "Till won't open",
  priority: "Urgent",
  status: "New",
  first_answered_at: null,
  sla: sla({
    first_reply: {
      target_hours: 1,
      due_at: "2026-12-09T06:00:00Z",
      close_at: "2026-12-09T05:45:00Z",
      done_at: null,
      state: "breached",
    },
    solve: {
      target_hours: 4,
      due_at: "2026-12-09T09:00:00Z",
      close_at: "2026-12-09T08:00:00Z",
      done_at: null,
      state: "close",
    },
  }),
});

beforeEach(() => {
  vi.useFakeTimers({ toFake: ["Date"], now: NOW });
});

afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllGlobals();
});

function setup(path = "/tickets") {
  const calls = mockApi({
    "GET /api/tickets": () => [onTrack, late],
    "GET /api/agents": () => agents,
    "GET /api/organizations": () => organizations,
    "GET /api/contacts": () => contacts,
  });
  renderAt(path, <TicketListPage />);
  return () => calls.filter((c) => c.method === "GET" && c.url.pathname === "/api/tickets");
}

describe("SLA in the ticket list", () => {
  it("shows the time left on each target, marks close ones and flags breached ones", async () => {
    setup();
    const row = (await screen.findByText("Till won't open")).closest("tr")!;
    const reply = within(row).getByText("2 hr over");
    expect(reply).toHaveAttribute("data-state", "breached");
    const solve = within(row).getByText("1 hr left");
    expect(solve).toHaveAttribute("data-state", "close");

    const other = screen.getByText("Booking page shows no free slots").closest("tr")!;
    expect(within(other).getByText("Met")).toHaveAttribute("data-state", "met");
    expect(within(other).getByText("1 hr left")).toHaveAttribute("data-state", "close");
  });

  it("filters to breached tickets, and keeps the filter in the address", async () => {
    const user = userEvent.setup();
    const ticketCalls = setup();
    await screen.findByText("Till won't open");
    const chip = screen.getByRole("button", { name: "Breached" });
    await user.click(chip);
    await waitFor(() => expect(ticketCalls().at(-1)!.url.searchParams.get("breached")).toBe("true"));
    expect(chip).toHaveAttribute("aria-pressed", "true");
    expect(screen.getByRole("button", { name: "Clear filters" })).toBeInTheDocument();
  });

  it("reads the breached filter from the address", async () => {
    const ticketCalls = setup("/tickets?breached=1");
    await screen.findByText("Till won't open");
    expect(ticketCalls()[0].url.searchParams.get("breached")).toBe("true");
    expect(screen.getByRole("button", { name: "Breached" })).toHaveAttribute("aria-pressed", "true");
  });
});

function openTicket(current: TicketSummary) {
  mockApi({
    "GET /api/tickets/1001": () => current,
    "GET /api/tickets/1001/timeline": () => [],
    "GET /api/agents": () => agents,
  });
  renderAt("/tickets/1001", <TicketDetailPage sections={slaSections} />, "/tickets/:number");
}

describe("SLA on the ticket page", () => {
  it("shows each target in the sidebar, with its due time and the time left", async () => {
    openTicket({ ...late, number: 1001 });
    const card = await screen.findByRole("region", { name: "SLA targets" });
    expect(within(card).getByText("First reply")).toBeInTheDocument();
    expect(within(card).getByText(/within 1 hour/)).toBeInTheDocument();
    expect(within(card).getByText("2 hr over")).toHaveAttribute("data-state", "breached");
    expect(within(card).getByText(/within 4 hours/)).toBeInTheDocument();
    expect(within(card).getByText("1 hr left")).toHaveAttribute("data-state", "close");
    expect(within(card).getAllByText(/^Due /)).toHaveLength(2);
  });

  it("flags a breached ticket in its header", async () => {
    openTicket({ ...late, number: 1001 });
    const header = (await screen.findByRole("heading", { level: 1, name: "Till won't open" })).closest("header")!;
    expect(within(header).getByText("SLA breached")).toHaveAttribute("data-state", "breached");
  });

  it("marks a ticket close to a target, and says when a target was met", async () => {
    openTicket(onTrack);
    const card = await screen.findByRole("region", { name: "SLA targets" });
    expect(within(card).getByText("Met")).toBeInTheDocument();
    expect(within(card).getByText(/^Done /)).toBeInTheDocument();
    const header = screen.getByRole("heading", { level: 1 }).closest("header")!;
    expect(within(header).getByText("Close to SLA target")).toBeInTheDocument();
  });
});
