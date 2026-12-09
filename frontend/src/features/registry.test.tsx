import { describe, expect, it } from "vitest";

import { collectRoutes, featureRoutes, navItems } from "./registry";

describe("feature routes", () => {
  it("finds the ticket list", () => {
    expect(featureRoutes.map((r) => r.path)).toContain("tickets");
    expect(navItems()[0]).toMatchObject({ to: "/tickets", label: "Tickets" });
  });

  it("orders the menu and accepts several routes from one feature", () => {
    const routes = collectRoutes({
      "./b/route.tsx": { default: { path: "b", element: null, nav: { label: "B", order: 20, icon: null } } },
      "./a/route.tsx": {
        default: [
          { path: "a", element: null, nav: { label: "A", order: 30, icon: null } },
          { path: "a/:id", element: null },
        ],
      },
    });
    expect(routes.map((r) => r.path)).toEqual(["a", "a/:id", "b"]);
    expect(navItems(routes).map((n) => n.label)).toEqual(["B", "A"]);
  });
});
