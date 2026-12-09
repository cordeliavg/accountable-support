import { describe, expect, it } from "vitest";

import type { TimelineEvent } from "../../api/ticketDetail";
import { defaultStatus } from "./Composer";
import { collectSections, sectionsFor, type TicketSection } from "./sections";
import { describeChange } from "./Timeline";

const Empty = () => null;

describe("ticket sections", () => {
  it("collects sections from every feature and orders them by placement", () => {
    const sections = collectSections({
      "../b/ticket-sections.tsx": { default: { id: "b", placement: "sidebar", order: 20, Component: Empty } },
      "../a/ticket-sections.tsx": {
        default: [
          { id: "a1", placement: "sidebar", order: 30, Component: Empty },
          { id: "a2", placement: "header", order: 1, Component: Empty },
        ],
      },
    });
    expect(sections.map((s: TicketSection) => s.id)).toEqual(["a1", "a2", "b"]);
    expect(sectionsFor("sidebar", sections).map((s) => s.id)).toEqual(["b", "a1"]);
    expect(sectionsFor("main", sections)).toEqual([]);
  });
});

describe("timeline wording", () => {
  const change = (kind: TimelineEvent["kind"], from: string, to: string, who: string | null = "Riley Brooks") =>
    describeChange({
      id: 1,
      kind,
      created_at: "2026-12-08T09:00:00Z",
      author: who ? { id: 1, name: who, type: "agent" } : null,
      body: null,
      old_value: from,
      new_value: to,
    });

  it("describes each kind of change", () => {
    expect(change("priority_change", "Normal", "High")).toBe("Riley Brooks changed the priority from Normal to High");
    expect(change("status_change", "Open", "Solved", null)).toBe("The team changed the status from Open to Solved");
    expect(change("assignee_change", "Unassigned", "Sofia Marin")).toBe(
      "Riley Brooks assigned the ticket to Sofia Marin",
    );
    expect(change("assignee_change", "Riley Brooks", "Sofia Marin", "Sofia Marin")).toBe(
      "Sofia Marin reassigned the ticket from Riley Brooks to Sofia Marin",
    );
    expect(change("assignee_change", "Riley Brooks", "Unassigned")).toBe("Riley Brooks unassigned the ticket");
  });

  it("suggests the usual next status", () => {
    expect(defaultStatus("reply", "Open")).toBe("Waiting on customer");
    expect(defaultStatus("reply", "Solved")).toBe("Solved");
    expect(defaultStatus("answer", "Solved")).toBe("Open");
  });
});
