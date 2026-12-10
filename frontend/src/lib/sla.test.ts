import { describe, expect, it } from "vitest";

import type { SlaClock } from "../api/types";
import { formatDuration, formatTarget, slaLabel, slaState } from "./sla";

// A High ticket's 4 hour first reply target, created at 09:00.
const clock = (overrides: Partial<SlaClock> = {}): SlaClock => ({
  target_hours: 4,
  due_at: "2026-12-09T13:00:00Z",
  close_at: "2026-12-09T12:00:00Z",
  done_at: null,
  state: "running",
  ...overrides,
});
const at = (time: string) => new Date(`2026-12-09T${time}Z`);

describe("slaState", () => {
  it("runs, gets close, then breaches as time passes", () => {
    expect(slaState(clock(), at("10:00:00"))).toBe("running");
    expect(slaState(clock(), at("12:00:00"))).toBe("close");
    expect(slaState(clock(), at("12:59:59"))).toBe("close");
    expect(slaState(clock(), at("13:00:00"))).toBe("breached");
  });

  it("is met or breached for good once the target is reached", () => {
    expect(slaState(clock({ done_at: "2026-12-09T12:30:00Z" }), at("23:00:00"))).toBe("met");
    expect(slaState(clock({ done_at: "2026-12-09T13:10:00Z" }), at("23:00:00"))).toBe("breached");
  });
});

describe("slaLabel", () => {
  it("shows the time left while the clock runs", () => {
    expect(slaLabel(clock(), at("09:40:00"))).toBe("3 hr left");
    expect(slaLabel(clock(), at("12:15:00"))).toBe("45 min left");
  });

  it("shows how far past the target an open ticket is", () => {
    expect(slaLabel(clock(), at("15:00:00"))).toBe("2 hr over");
  });

  it("shows met, or how late the target was reached", () => {
    expect(slaLabel(clock({ done_at: "2026-12-09T10:00:00Z" }))).toBe("Met");
    expect(slaLabel(clock({ done_at: "2026-12-09T13:25:00Z" }))).toBe("Late by 25 min");
  });
});

describe("formatDuration", () => {
  it.each([
    [30_000, "1 min"],
    [45 * 60_000, "45 min"],
    [3 * 3_600_000, "3 hr"],
    [(2 * 60 + 5) * 60_000, "2 hr 5 min"],
    [(5 * 60 + 40) * 60_000, "6 hr"],
    [(2 * 24 + 4) * 3_600_000, "2 d 4 hr"],
    [7 * 24 * 3_600_000, "7 d"],
    [(47 * 60 + 50) * 60_000, "2 d"],
  ])("%d ms is %s", (ms, text) => {
    expect(formatDuration(ms)).toBe(text);
  });
});

describe("formatTarget", () => {
  it.each([
    [1, "1 hour"],
    [8, "8 hours"],
    [24, "1 day"],
    [72, "3 days"],
    [168, "1 week"],
  ])("%d hours is %s", (hours, text) => {
    expect(formatTarget(hours)).toBe(text);
  });
});
