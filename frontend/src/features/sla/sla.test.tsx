import { render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { agents, contacts, organizations, sla, ticket } from "../../test/fixtures";
import { mockApi, renderAt } from "../../test/render";
import { TicketListPage } from "../tickets/TicketListPage";
import { SlaPanel } from "./SlaPanel";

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

describe("SLA panel for the ticket page", () => {
  it("shows each target, its due time and the time left", () => {
    render(<SlaPanel sla={late.sla} />);
    const panel = screen.getByRole("region", { name: "SLA targets" });
    expect(within(panel).getByText("First reply")).toBeInTheDocument();
    expect(within(panel).getByText(/within 1 hour/)).toBeInTheDocument();
    expect(within(panel).getByText("2 hr over")).toHaveAttribute("data-state", "breached");
    expect(within(panel).getByText(/within 4 hours/)).toBeInTheDocument();
    expect(within(panel).getByText("1 hr left")).toHaveAttribute("data-state", "close");
    expect(within(panel).getAllByText(/^Due /)).toHaveLength(2);
  });

  it("says when a target was met", () => {
    render(<SlaPanel sla={onTrack.sla} />);
    expect(screen.getByText("Met")).toBeInTheDocument();
    expect(screen.getByText(/^Done /)).toBeInTheDocument();
  });
});
