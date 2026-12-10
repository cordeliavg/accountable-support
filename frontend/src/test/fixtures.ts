import type { Agent, Contact, Organization, TicketSla, TicketSummary } from "../api/types";

export const agents: Agent[] = [
  { id: 1, name: "Riley Brooks", email: "riley.brooks@accountable.example" },
  { id: 2, name: "Sofia Marin", email: "sofia.marin@accountable.example" },
];

export const organizations: Organization[] = [
  { id: 1, name: "Bluebird Bakery", industry: "Food and drink" },
  { id: 2, name: "Lantern Hotels", industry: "Hospitality" },
];

export const contacts: Contact[] = [
  {
    id: 10,
    name: "Ines Moreau",
    job_title: "Founder",
    email: "ines.moreau@bluebirdbakery.example",
    organization_id: 1,
    organization_name: "Bluebird Bakery",
  },
  {
    id: 11,
    name: "Elena Petrova",
    job_title: "Head of Operations",
    email: "elena.petrova@lanternhotels.example",
    organization_id: 2,
    organization_name: "Lantern Hotels",
  },
];

export function ticket(overrides: Partial<TicketSummary> = {}): TicketSummary {
  return {
    number: 1001,
    subject: "Booking page shows no free slots",
    priority: "High",
    status: "Open",
    created_at: "2026-12-08T09:00:00Z",
    updated_at: "2026-12-09T09:00:00Z",
    first_answered_at: "2026-12-08T10:00:00Z",
    solved_at: null,
    contact: { id: 11, name: "Elena Petrova", email: "elena.petrova@lanternhotels.example" },
    organization: { id: 2, name: "Lantern Hotels" },
    assignee: { id: 1, name: "Riley Brooks" },
    sla: sla(),
    ...overrides,
  };
}

/** A High ticket created 8 Dec 09:00, answered within its 4 hours, with its 1 day solve target still to meet. */
export function sla(overrides: Partial<TicketSla> = {}): TicketSla {
  return {
    first_reply: {
      target_hours: 4,
      due_at: "2026-12-08T13:00:00Z",
      close_at: "2026-12-08T12:00:00Z",
      done_at: "2026-12-08T10:00:00Z",
      state: "met",
    },
    solve: {
      target_hours: 24,
      due_at: "2026-12-09T09:00:00Z",
      close_at: "2026-12-09T03:00:00Z",
      done_at: null,
      state: "breached",
    },
    breached: true,
    close: false,
    ...overrides,
  };
}
