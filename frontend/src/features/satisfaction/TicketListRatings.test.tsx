import { screen, within } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";

import type { Rating } from "../../api/satisfaction";
import { agents, contacts, organizations, ticket } from "../../test/fixtures";
import { mockApi, renderAt } from "../../test/render";
import { TicketListPage } from "../tickets/TicketListPage";

const tickets = [
  ticket({ number: 1001, subject: "Rated ticket", status: "Solved", solved_at: "2026-12-08T12:00:00Z" }),
  ticket({ number: 1002, subject: "Unrated ticket", status: "Solved", solved_at: "2026-12-08T12:00:00Z" }),
  ticket({ number: 1003, subject: "Open ticket" }),
];

const ratings: Rating[] = [
  { ticket_number: 1001, score: 2, comment: "Too slow.", rated_at: "2026-12-09T09:00:00Z" },
];

function setup(ratingsHandler: () => unknown) {
  mockApi({
    "GET /api/tickets": () => tickets,
    "GET /api/satisfaction/ratings": ratingsHandler,
    "GET /api/agents": () => agents,
    "GET /api/organizations": () => organizations,
    "GET /api/contacts": () => contacts,
  });
  renderAt("/tickets", <TicketListPage />);
}

const row = async (subject: string) => (await screen.findByText(subject)).closest("tr")!;

describe("ratings in the ticket list", () => {
  afterEach(() => vi.unstubAllGlobals());

  it("shows each solved ticket's rating, with the comment on hover", async () => {
    setup(() => ratings);
    expect(screen.getByRole("columnheader", { name: "Rating" })).toBeInTheDocument();
    const rated = await row("Rated ticket");
    const badge = await within(rated).findByText("Rated 2 out of 5, unhappy", { exact: false });
    expect(badge.closest(".rating-badge")).toHaveAttribute("title", "Rated 2 out of 5, unhappy: “Too slow.”");
    expect(within(await row("Unrated ticket")).getByText("Not rated")).toBeInTheDocument();
    expect(within(await row("Open ticket")).queryByText("Not rated")).not.toBeInTheDocument();
  });

  it("still lists tickets when the ratings can't be loaded", async () => {
    setup(() => new Response("{}", { status: 500 }));
    expect(await screen.findByText("Rated ticket")).toBeInTheDocument();
  });
});
