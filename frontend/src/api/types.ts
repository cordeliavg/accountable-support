export const PRIORITIES = ["Low", "Normal", "High", "Urgent"] as const;
export const STATUSES = ["New", "Open", "Waiting on customer", "Solved"] as const;

export type Priority = (typeof PRIORITIES)[number];
export type Status = (typeof STATUSES)[number];

export interface Ref {
  id: number;
  name: string;
}

export interface TicketSummary {
  number: number;
  subject: string;
  priority: Priority;
  status: Status;
  created_at: string;
  updated_at: string;
  first_answered_at: string | null;
  solved_at: string | null;
  contact: Ref & { email: string };
  organization: Ref;
  assignee: Ref | null;
  sla: TicketSla;
}

export type SlaState = "running" | "close" | "breached" | "met";

/** One SLA target on one ticket, as the backend worked it out when the ticket was fetched. */
export interface SlaClock {
  target_hours: number;
  due_at: string;
  /** When the clock counts as close to its target, if it's still running then. */
  close_at: string;
  /** When the target was reached (first reply or solved), or null while the clock runs. */
  done_at: string | null;
  state: SlaState;
}

export interface TicketSla {
  first_reply: SlaClock;
  solve: SlaClock;
  breached: boolean;
  close: boolean;
}

export interface SlaTarget {
  priority: Priority;
  first_reply_hours: number;
  solve_hours: number;
}

export interface Agent {
  id: number;
  name: string;
  email: string;
}

export interface Organization {
  id: number;
  name: string;
  industry: string;
}

export interface Contact {
  id: number;
  name: string;
  job_title: string;
  email: string;
  organization_id: number;
  organization_name: string;
}

export interface NewTicket {
  subject: string;
  contact_id: number;
  priority: Priority;
  assignee_id: number | null;
  message: string;
}

export type SortKey =
  | "number"
  | "subject"
  | "customer"
  | "organization"
  | "priority"
  | "status"
  | "assignee"
  | "created_at"
  | "updated_at";

export type SortOrder = "asc" | "desc";

export interface TicketQuery {
  q?: string;
  status?: Status[];
  priority?: Priority[];
  organizationId?: number[];
  /** Agent ids as strings, or "unassigned". */
  assignee?: string[];
  /** Only tickets past a first reply or solve target. */
  breached?: boolean;
  sort?: SortKey;
  order?: SortOrder;
}
