import { screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, beforeAll, describe, expect, it, vi } from "vitest";

import { mockApi, renderAt } from "../../test/render";
import type { Dashboard } from "./api";
import { DashboardPage, readWeeks } from "./DashboardPage";

function week(week_start: string, extra: Partial<Dashboard["weeks"][number]> = {}) {
  return {
    week_start,
    created: 10,
    solved: 8,
    first_reply_breaches: 1,
    solve_breaches: 2,
    ratings: 0,
    satisfaction: null,
    ...extra,
  };
}

function dashboard(extra: Partial<Dashboard> = {}): Dashboard {
  return {
    generated_at: "2026-12-09T12:00:00Z",
    weeks: [week("2026-11-30", { created: 18 }), week("2026-12-07", { created: 5, solved: 3 })],
    priorities: [
      {
        priority: "Urgent",
        first_reply_target_hours: 1,
        solve_target_hours: 4,
        answered: 12,
        solved: 9,
        median_first_reply_hours: 0.5,
        median_solve_hours: 2.2,
      },
      {
        priority: "Low",
        first_reply_target_hours: 24,
        solve_target_hours: 168,
        answered: 4,
        solved: 0,
        median_first_reply_hours: 15.6,
        median_solve_hours: null,
      },
    ],
    totals: {
      created: 143,
      solved: 117,
      open_now: 31,
      open_past_target: 18,
      first_reply_breaches: 25,
      solve_breaches: 34,
      median_first_reply_hours: 4.09,
      median_solve_hours: 32.8,
      ratings: 0,
      satisfaction: null,
    },
    satisfaction_available: false,
    ...extra,
  };
}

describe("dashboard", () => {
  beforeAll(() => {
    // jsdom has no layout, so give the charts a size observer that does nothing.
    globalThis.ResizeObserver ??= class {
      observe() {}
      unobserve() {}
      disconnect() {}
    } as unknown as typeof ResizeObserver;
  });
  afterEach(() => vi.unstubAllGlobals());

  it("shows the totals at a glance", async () => {
    mockApi({ "GET /api/dashboard": () => dashboard() });
    renderAt("/dashboard", <DashboardPage />);

    const tiles = await screen.findByRole("region", { name: "At a glance" });
    expect(within(tiles).getByText("143")).toBeInTheDocument();
    expect(within(tiles).getByText("117 solved")).toBeInTheDocument();
    expect(within(tiles).getByText("18 past a target")).toBeInTheDocument();
    expect(within(tiles).getByText("4.1 hr")).toBeInTheDocument();
    expect(within(tiles).getByText("33 hr")).toBeInTheDocument();
    expect(within(tiles).getByText("None yet")).toBeInTheDocument();
  });

  it("has the four charts, each with its numbers as a table", async () => {
    mockApi({ "GET /api/dashboard": () => dashboard() });
    renderAt("/dashboard", <DashboardPage />);

    const volume = await screen.findByRole("region", { name: "Ticket volume by week" });
    const rows = within(volume).getAllByRole("row", { hidden: true });
    expect(rows.map((r) => r.textContent)).toEqual(["Week ofCreatedSolved", "30 Nov188", "7 Dec53"]);

    const times = screen.getByRole("region", { name: "Median time to first reply and to solve" });
    expect(within(times).getByText("30 min")).toBeInTheDocument();
    expect(within(times).getByText("1 week")).toBeInTheDocument();
    expect(within(times).getByText("No data")).toBeInTheDocument();

    expect(screen.getByRole("region", { name: "SLA breaches by week" })).toBeInTheDocument();
    const satisfaction = screen.getByRole("region", { name: "Satisfaction over time" });
    expect(within(satisfaction).getByText("No ratings yet")).toBeInTheDocument();
  });

  it("shows satisfaction once there are ratings", async () => {
    const data = dashboard({
      satisfaction_available: true,
      weeks: [week("2026-12-07", { ratings: 3, satisfaction: 4.33 })],
      totals: { ...dashboard().totals, ratings: 3, satisfaction: 4.33 },
    });
    mockApi({ "GET /api/dashboard": () => data });
    renderAt("/dashboard", <DashboardPage />);

    expect(await screen.findByText("4.3 / 5")).toBeInTheDocument();
    expect(screen.getByText("3 ratings")).toBeInTheDocument();
    const satisfaction = screen.getByRole("region", { name: "Satisfaction over time" });
    expect(within(satisfaction).queryByText("No ratings yet")).not.toBeInTheDocument();
    expect(within(satisfaction).getByText("4.3")).toBeInTheDocument();
  });

  it("changes the period and keeps it in the address", async () => {
    const calls = mockApi({ "GET /api/dashboard": () => dashboard() });
    const { router } = renderAt("/dashboard", <DashboardPage />);
    await screen.findByRole("region", { name: "At a glance" });
    expect(calls.at(-1)?.url.searchParams.get("weeks")).toBe("13");

    await userEvent.click(screen.getByRole("button", { name: "4 weeks" }));
    expect(screen.getByRole("button", { name: "4 weeks" })).toHaveAttribute("aria-pressed", "true");
    expect(router.state.location.search).toBe("?weeks=4");
    await vi.waitFor(() => expect(calls.at(-1)?.url.searchParams.get("weeks")).toBe("4"));
  });

  it("reads only the periods it offers", () => {
    expect(readWeeks(new URLSearchParams("weeks=26"))).toBe(26);
    expect(readWeeks(new URLSearchParams("weeks=7"))).toBe(13);
    expect(readWeeks(new URLSearchParams())).toBe(13);
  });

  it("says so when it can't load", async () => {
    mockApi({
      "GET /api/dashboard": () => new Response(JSON.stringify({ detail: "Database is busy" }), { status: 500 }),
    });
    renderAt("/dashboard", <DashboardPage />);
    expect(await screen.findByRole("alert")).toHaveTextContent("Database is busy");
  });
});
