import { describe, expect, it } from "vitest";

import { firstOrderFor, hasFilters, readQuery, writeQuery } from "./query";

describe("ticket list address", () => {
  it("reads defaults from an empty address", () => {
    const query = readQuery(new URLSearchParams());
    expect(query).toMatchObject({ q: "", status: [], priority: [], sort: "created_at", order: "desc" });
    expect(hasFilters(query)).toBe(false);
  });

  it("round-trips search, filters and sort", () => {
    const query = {
      q: "wifi",
      status: ["Open" as const, "New" as const],
      priority: ["Urgent" as const],
      organizationId: [3],
      assignee: ["unassigned"],
      breached: true,
      sort: "priority" as const,
      order: "asc" as const,
    };
    expect(readQuery(writeQuery(query))).toEqual(query);
  });

  it("drops values it doesn't know", () => {
    const query = readQuery(new URLSearchParams("status=Lost&priority=Meh&sort=password&order=up&assignee=x&org=-1"));
    expect(query).toMatchObject({
      status: [],
      priority: [],
      assignee: [],
      organizationId: [],
      sort: "created_at",
      order: "desc",
    });
  });

  it("counts the breached filter as a filter", () => {
    const query = readQuery(new URLSearchParams("breached=1"));
    expect(query.breached).toBe(true);
    expect(hasFilters(query)).toBe(true);
    expect(writeQuery({ breached: false }).toString()).toBe("");
  });

  it("leaves the default sort out of the address", () => {
    expect(writeQuery({ sort: "created_at", order: "desc" }).toString()).toBe("");
  });

  it("starts dates and priority with the newest or most urgent", () => {
    expect(firstOrderFor("created_at")).toBe("desc");
    expect(firstOrderFor("priority")).toBe("desc");
    expect(firstOrderFor("subject")).toBe("asc");
  });
});
