import { describe, expect, it } from "vitest";

import { initials, timeAgo } from "./format";

describe("format", () => {
  const now = new Date("2026-12-09T12:00:00Z");

  it("says how long ago", () => {
    expect(timeAgo("2026-12-09T11:59:30Z", now)).toBe("just now");
    expect(timeAgo("2026-12-09T11:55:00Z", now)).toBe("5 min. ago");
    expect(timeAgo("2026-12-09T09:00:00Z", now)).toBe("3 hr. ago");
    expect(timeAgo("2026-12-08T12:00:00Z", now)).toBe("yesterday");
    expect(timeAgo("2026-11-29T12:00:00Z", now)).toBe("10 days ago");
  });

  it("makes initials", () => {
    expect(initials("Riley Brooks")).toBe("RB");
    expect(initials("Tomás Reyes")).toBe("TR");
  });
});
