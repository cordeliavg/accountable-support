import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";

import { api } from "./client";
import { ticketKeys } from "./tickets";
import type { Priority, Status, TicketSummary } from "./types";

export type EventKind =
  | "customer_message"
  | "reply"
  | "note"
  | "status_change"
  | "priority_change"
  | "assignee_change";

export interface TimelineEvent {
  id: number;
  kind: EventKind;
  created_at: string;
  /** Who wrote it or made the change; null for a change made while nobody had the ticket. */
  author: { id: number; name: string; type: "agent" | "contact" } | null;
  body: string | null;
  old_value: string | null;
  new_value: string | null;
}

export interface ReplyInput {
  body: string;
  status?: Status;
  /** Only for an unassigned ticket: who writes it. They become the assignee. */
  agent_id?: number;
}

export type NoteInput = Omit<ReplyInput, "status">;

export interface CustomerAnswerInput {
  body: string;
  status?: Status;
}

export interface TicketChange {
  status?: Status;
  priority?: Priority;
  /** null unassigns the ticket. */
  assignee_id?: number | null;
}

/** Under ticketKeys.all, so anything that invalidates tickets refreshes the timeline too. */
export const timelineKey = (number: number) => [...ticketKeys.all, "timeline", number] as const;

export function useTicket(number: number) {
  return useQuery({
    queryKey: ticketKeys.one(number),
    queryFn: () => api<TicketSummary>(`/tickets/${number}`),
  });
}

export function useTimeline(number: number) {
  return useQuery({
    queryKey: timelineKey(number),
    queryFn: () => api<TimelineEvent[]>(`/tickets/${number}/timeline`),
  });
}

function useTicketMutation<Input>(request: (input: Input) => Promise<TicketSummary>) {
  const client = useQueryClient();
  return useMutation({
    mutationFn: request,
    onSuccess: (ticket) => {
      client.setQueryData(ticketKeys.one(ticket.number), ticket);
      return client.invalidateQueries({ queryKey: ticketKeys.all });
    },
  });
}

const post = (path: string, body: unknown) => api<TicketSummary>(path, { method: "POST", body: JSON.stringify(body) });

export function useAddReply(number: number) {
  return useTicketMutation((input: ReplyInput) => post(`/tickets/${number}/replies`, input));
}

export function useAddNote(number: number) {
  return useTicketMutation((input: NoteInput) => post(`/tickets/${number}/notes`, input));
}

export function useAddCustomerAnswer(number: number) {
  return useTicketMutation((input: CustomerAnswerInput) => post(`/tickets/${number}/customer-messages`, input));
}

export function useChangeTicket(number: number) {
  return useTicketMutation((change: TicketChange) =>
    api<TicketSummary>(`/tickets/${number}`, { method: "PATCH", body: JSON.stringify(change) }),
  );
}
