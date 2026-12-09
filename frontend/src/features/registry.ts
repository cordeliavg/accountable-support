import type { ReactNode } from "react";

/**
 * Each feature folder has a route.tsx that default-exports one FeatureRoute or a list of them.
 * They are picked up automatically, so features can be added without editing a shared file.
 */
export interface FeatureRoute {
  /** Path under the app, such as "tickets" or "tickets/:number". */
  path: string;
  element: ReactNode;
  /** Shown in the sidebar when set, lowest order first. */
  nav?: { label: string; order: number; icon: ReactNode };
  /** Shown on its own, without the team's sidebar, such as a page a customer opens from a link. */
  standalone?: boolean;
}

type RouteModule = { default: FeatureRoute | FeatureRoute[] };

export function collectRoutes(modules: Record<string, RouteModule>): FeatureRoute[] {
  return Object.keys(modules)
    .sort()
    .flatMap((key) => {
      const exported = modules[key].default;
      return Array.isArray(exported) ? exported : [exported];
    });
}

export const featureRoutes: FeatureRoute[] = collectRoutes(
  import.meta.glob<RouteModule>("./*/route.tsx", { eager: true }),
);

export function navItems(routes: FeatureRoute[] = featureRoutes) {
  return routes
    .filter((r): r is FeatureRoute & { nav: NonNullable<FeatureRoute["nav"]> } => Boolean(r.nav))
    .sort((a, b) => a.nav.order - b.nav.order)
    .map((r) => ({ to: `/${r.path}`, ...r.nav }));
}
