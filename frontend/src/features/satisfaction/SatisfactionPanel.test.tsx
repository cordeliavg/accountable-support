import { screen, waitFor } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";

import type { TicketSatisfaction } from "../../api/satisfaction";
import { mockApi, renderAt } from "../../test/render";
import { SatisfactionPanel } from "./SatisfactionPanel";

function setup(data: TicketSatisfaction) {
  mockApi({ "GET /api/tickets/1042/satisfaction": () => data });
  renderAt("/tickets/1042", <SatisfactionPanel ticketNumber={1042} />);
}

const base: TicketSatisfaction = { ticket_number: 1042, link: null, score: null, comment: null, rated_at: null };

describe("satisfaction panel", () => {
  afterEach(() => vi.unstubAllGlobals());

  it("shows the rating, the comment and the customer's link", async () => {
    setup({ ...base, link: "/satisfaction/abc", score: 5, comment: "Great service.", rated_at: "2026-12-08T12:00:00Z" });
    expect(await screen.findByRole("img", { name: "Rated 5 out of 5, very happy" })).toBeInTheDocument();
    expect(screen.getByText("Very happy")).toBeInTheDocument();
    expect(screen.getByText("Great service.")).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "Open the page" })).toHaveAttribute("href", "/satisfaction/abc");
  });

  it("shows the link on a solved ticket that isn't rated yet", async () => {
    setup({ ...base, link: "/satisfaction/abc" });
    expect(await screen.findByText("The customer hasn't rated this answer yet.")).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "Open the page" })).toBeInTheDocument();
  });

  it("shows nothing before the ticket is solved", async () => {
    const calls = mockApi({ "GET /api/tickets/1042/satisfaction": () => base });
    const { container } = renderAt("/tickets/1042", <SatisfactionPanel ticketNumber={1042} />);
    await waitFor(() => expect(calls).toHaveLength(1));
    await waitFor(() => expect(container).toBeEmptyDOMElement());
  });

  it("keeps the rating of a ticket that was opened again, without the link", async () => {
    setup({ ...base, score: 3, comment: "OK in the end." });
    expect(await screen.findByText("OK in the end.")).toBeInTheDocument();
    expect(screen.queryByRole("link")).not.toBeInTheDocument();
  });
});
