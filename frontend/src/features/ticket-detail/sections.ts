import type { ComponentType } from "react";

import type { TicketSummary } from "../../api/types";

/**
 * Other features add to the ticket page without editing it: a feature folder can have a
 * `ticket-sections.tsx` that default-exports one TicketSection or a list of them.
 *
 * - "header": under the subject, next to the status and priority. Keep it small, such as SLA timers.
 * - "sidebar": a card in the right-hand column, under the ticket's details. Such as a linked article or a rating.
 * - "main": a panel under the conversation and the reply box.
 */
export type TicketSectionPlacement = "header" | "sidebar" | "main";

export interface TicketSection {
  id: string;
  placement: TicketSectionPlacement;
  /** Lowest first, within its placement. The ticket's own cards and panels come first. */
  order: number;
  /** A heading for a sidebar or main card. Leave it out to draw the whole card yourself. */
  title?: string;
  Component: ComponentType<{ ticket: TicketSummary }>;
}

type SectionModule = { default: TicketSection | TicketSection[] };

export function collectSections(modules: Record<string, SectionModule>): TicketSection[] {
  return Object.keys(modules)
    .sort()
    .flatMap((key) => {
      const exported = modules[key].default;
      return Array.isArray(exported) ? exported : [exported];
    });
}

export const ticketSections: TicketSection[] = collectSections(
  import.meta.glob<SectionModule>("../*/ticket-sections.tsx", { eager: true }),
);

export function sectionsFor(placement: TicketSectionPlacement, sections: TicketSection[] = ticketSections) {
  return sections.filter((s) => s.placement === placement).sort((a, b) => a.order - b.order);
}
