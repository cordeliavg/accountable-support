import { keepPreviousData, useMutation, useQuery, useQueryClient } from "@tanstack/react-query";

import { api, queryString } from "./client";
import type { Agent, Contact, NewTicket, Organization, TicketQuery, TicketSummary } from "./types";

export const ticketKeys = {
  all: ["tickets"] as const,
  list: (query: TicketQuery) => ["tickets", "list", query] as const,
  one: (number: number) => ["tickets", "one", number] as const,
};

export function fetchTickets(query: TicketQuery): Promise<TicketSummary[]> {
  return api(
    `/tickets${queryString({
      q: query.q?.trim() || undefined,
      status: query.status,
      priority: query.priority,
      organization_id: query.organizationId,
      assignee: query.assignee,
      breached: query.breached ? "true" : undefined,
      sort: query.sort,
      order: query.order,
    })}`,
  );
}

export function useTickets(query: TicketQuery) {
  return useQuery({
    queryKey: ticketKeys.list(query),
    queryFn: () => fetchTickets(query),
    placeholderData: keepPreviousData,
  });
}

export function useCreateTicket() {
  const client = useQueryClient();
  return useMutation({
    mutationFn: (ticket: NewTicket) => api<TicketSummary>("/tickets", { method: "POST", body: JSON.stringify(ticket) }),
    onSuccess: () => client.invalidateQueries({ queryKey: ticketKeys.all }),
  });
}

export function useAgents() {
  return useQuery({ queryKey: ["agents"], queryFn: () => api<Agent[]>("/agents"), staleTime: Infinity });
}

export function useOrganizations() {
  return useQuery({
    queryKey: ["organizations"],
    queryFn: () => api<Organization[]>("/organizations"),
    staleTime: Infinity,
  });
}

export function useContacts() {
  return useQuery({ queryKey: ["contacts"], queryFn: () => api<Contact[]>("/contacts"), staleTime: Infinity });
}
