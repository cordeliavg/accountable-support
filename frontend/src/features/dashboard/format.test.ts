import { describe, expect, it } from "vitest";

import { formatHours, formatTarget, shareOfTarget, weekLabel } from "./format";

describe("dashboard formatting", () => {
  it("shows durations in minutes, hours or days", () => {
    expect(formatHours(0.56)).toBe("34 min");
    expect(formatHours(0.001)).toBe("1 min");
    expect(formatHours(4.44)).toBe("4.4 hr");
    expect(formatHours(15.58)).toBe("16 hr");
    expect(formatHours(72.12)).toBe("3 days");
    expect(formatHours(null)).toBe("No data");
  });

  it("names targets plainly", () => {
    expect(formatTarget(1)).toBe("1 hr");
    expect(formatTarget(24)).toBe("1 day");
    expect(formatTarget(72)).toBe("3 days");
    expect(formatTarget(168)).toBe("1 week");
  });

  it("labels a week by its Monday", () => {
    expect(weekLabel("2026-12-07")).toBe("7 Dec");
  });

  it("works out the share of a target", () => {
    expect(shareOfTarget(2, 4)).toBe(50);
    expect(shareOfTarget(null, 4)).toBeNull();
  });
});
