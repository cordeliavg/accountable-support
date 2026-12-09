import { screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, it, vi } from "vitest";

import type { Survey } from "../../api/satisfaction";
import { appRoutes } from "../../App";
import { mockApi, renderAt } from "../../test/render";
import { SatisfactionPage } from "./SatisfactionPage";

const TOKEN = "abc123";

function survey(overrides: Partial<Survey> = {}): Survey {
  return {
    ticket_number: 1042,
    subject: "Booking page shows no free slots",
    customer_name: "Elena Petrova",
    organization_name: "Lantern Hotels",
    solved_at: "2026-12-08T10:00:00Z",
    can_rate: true,
    score: null,
    comment: null,
    rated_at: null,
    ...overrides,
  };
}

function setup(initial: Survey | Response) {
  let current = initial;
  const calls = mockApi({
    [`GET /api/satisfaction/${TOKEN}`]: () => (current instanceof Response ? current.clone() : current),
    [`PUT /api/satisfaction/${TOKEN}`]: (_url, init) => {
      const body = JSON.parse(String(init!.body));
      current = survey({ score: body.score, comment: body.comment || null, rated_at: "2026-12-09T12:00:00Z" });
      return new Response(JSON.stringify(current), { status: 200 });
    },
  });
  renderAt(`/satisfaction/${TOKEN}`, <SatisfactionPage />, "/satisfaction/:token");
  return calls;
}

describe("satisfaction page", () => {
  afterEach(() => vi.unstubAllGlobals());

  it("takes a rating and a comment, then thanks the customer", async () => {
    const user = userEvent.setup();
    const calls = setup(survey());
    expect(await screen.findByRole("heading", { name: "Booking page shows no free slots" })).toBeInTheDocument();
    expect(screen.getByText("#1042")).toBeInTheDocument();

    await user.click(screen.getByRole("radio", { name: "4, Happy" }));
    expect(screen.getByText("Happy", { selector: ".score-caption" })).toBeInTheDocument();
    await user.type(screen.getByLabelText(/Anything you'd like to tell us/), "Quick and clear.");
    await user.click(screen.getByRole("button", { name: "Send rating" }));

    expect(await screen.findByRole("heading", { name: "Thank you, Elena" })).toBeInTheDocument();
    expect(screen.getByText("You rated our answer 4 out of 5, happy.")).toBeInTheDocument();
    expect(screen.getByText("Quick and clear.")).toBeInTheDocument();
    const put = calls.find((c) => c.method === "PUT")!;
    expect(put.body).toEqual({ score: 4, comment: "Quick and clear." });
  });

  it("asks for a score before sending", async () => {
    const user = userEvent.setup();
    const calls = setup(survey());
    await user.click(await screen.findByRole("button", { name: "Send rating" }));
    expect(screen.getByText("Choose a rating from 1 to 5.")).toBeInTheDocument();
    expect(calls.some((c) => c.method === "PUT")).toBe(false);
  });

  it("shows an earlier rating and lets the customer change it", async () => {
    const user = userEvent.setup();
    setup(survey({ score: 2, comment: "Too slow.", rated_at: "2026-12-08T12:00:00Z" }));
    expect(await screen.findByText("You rated our answer 2 out of 5, unhappy.")).toBeInTheDocument();
    await user.click(screen.getByRole("button", { name: "Change your rating" }));
    expect(screen.getByRole("radio", { name: "2, Unhappy" })).toBeChecked();
    expect(screen.getByLabelText(/Anything you'd like to tell us/)).toHaveValue("Too slow.");
    await user.click(screen.getByRole("radio", { name: "5, Very happy" }));
    await user.click(screen.getByRole("button", { name: "Send rating" }));
    await waitFor(() => expect(screen.getByText("You rated our answer 5 out of 5, very happy.")).toBeInTheDocument());
  });

  it("explains when the ticket is open again", async () => {
    setup(survey({ can_rate: false }));
    expect(await screen.findByText(/can't be rated just now/)).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "Send rating" })).not.toBeInTheDocument();
  });

  it("explains a link that doesn't work", async () => {
    setup(new Response(JSON.stringify({ detail: "This link doesn't match a ticket" }), { status: 404 }));
    expect(await screen.findByRole("heading", { name: "This link doesn't work" })).toBeInTheDocument();
  });

  it("is shown without the team's sidebar", () => {
    const [team, ...standalone] = appRoutes();
    expect(team.children!.some((r) => r.path === "satisfaction/:token")).toBe(false);
    expect(standalone.map((r) => r.path)).toContain("/satisfaction/:token");
  });
});
