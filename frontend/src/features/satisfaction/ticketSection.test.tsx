import { screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, it, vi } from "vitest";

import type { TicketSatisfaction } from "../../api/satisfaction";
import type { TicketSummary } from "../../api/types";
import { agents, ticket } from "../../test/fixtures";
import { mockApi, renderAt } from "../../test/render";
import { ticketSections } from "../ticket-detail/sections";
import { TicketDetailPage } from "../ticket-detail/TicketDetailPage";
import section from "./ticket-sections";

function setup(initial: TicketSummary) {
  let state = initial;
  const calls = mockApi({
    "GET /api/tickets/1001": () => state,
    "GET /api/tickets/1001/timeline": () => [],
    "GET /api/agents": () => agents,
    "GET /api/tickets/1001/satisfaction": (): TicketSatisfaction =>
      state.status === "Solved"
        ? { ticket_number: 1001, link: "/satisfaction/abc", score: 4, comment: "Quick fix.", rated_at: null }
        : { ticket_number: 1001, link: null, score: null, comment: null, rated_at: null },
    "PATCH /api/tickets/1001": (_url, init) => (state = { ...state, ...JSON.parse(String(init?.body)) }),
  });
  renderAt("/tickets/1001", <TicketDetailPage sections={[section]} />, "/tickets/:number");
  return calls;
}

describe("satisfaction on the ticket page", () => {
  afterEach(() => vi.unstubAllGlobals());

  it("is picked up by the ticket page's sidebar", () => {
    expect(ticketSections).toContainEqual(expect.objectContaining({ id: "satisfaction", placement: "sidebar" }));
  });

  it("shows the rating, the comment and the customer's link on a solved ticket", async () => {
    setup(ticket({ status: "Solved", solved_at: "2026-12-09T08:00:00Z" }));
    expect(await screen.findByRole("heading", { name: "Customer satisfaction" })).toBeInTheDocument();
    expect(screen.getByRole("img", { name: "Rated 4 out of 5, happy" })).toBeInTheDocument();
    expect(screen.getByText("Quick fix.")).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "Open the page" })).toHaveAttribute("href", "/satisfaction/abc");
  });

  it("appears once the ticket is solved", async () => {
    const user = userEvent.setup();
    setup(ticket({ status: "Open" }));
    await screen.findByRole("heading", { name: "Booking page shows no free slots" });
    expect(screen.queryByRole("heading", { name: "Customer satisfaction" })).not.toBeInTheDocument();

    await user.selectOptions(screen.getByLabelText("Status"), "Solved");
    await waitFor(() =>
      expect(screen.getByRole("link", { name: "Open the page" })).toHaveAttribute("href", "/satisfaction/abc"),
    );
  });
});
