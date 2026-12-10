import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";

import { api } from "./client";
import { ticketKeys } from "./tickets";

export const SCORES = [1, 2, 3, 4, 5] as const;
export type Score = (typeof SCORES)[number];

export const SCORE_LABELS: Record<Score, string> = {
  1: "Very unhappy",
  2: "Unhappy",
  3: "Okay",
  4: "Happy",
  5: "Very happy",
};

/** A customer's rating of a solved ticket. */
export interface Rating {
  ticket_number: number;
  score: Score;
  comment: string | null;
  rated_at: string;
}

/** What the team sees on a ticket: the customer's link while it's solved, and any rating. */
export interface TicketSatisfaction {
  ticket_number: number;
  link: string | null;
  score: Score | null;
  comment: string | null;
  rated_at: string | null;
}

/** What the customer sees on their satisfaction page. */
export interface Survey {
  ticket_number: number;
  subject: string;
  customer_name: string;
  organization_name: string;
  solved_at: string | null;
  can_rate: boolean;
  score: Score | null;
  comment: string | null;
  rated_at: string | null;
}

export interface RatingInput {
  score: Score;
  comment: string;
}

export const satisfactionKeys = {
  ratings: ["satisfaction", "ratings"] as const,
  ticket: (number: number, status?: string) => ["satisfaction", "ticket", number, status] as const,
  survey: (token: string) => ["satisfaction", "survey", token] as const,
};

/** Every rating, newest first. */
export function useRatings() {
  return useQuery({
    queryKey: satisfactionKeys.ratings,
    queryFn: () => api<Rating[]>("/satisfaction/ratings"),
    retry: false,
  });
}

/** Ratings keyed by ticket number, for showing next to tickets. */
export function ratingsByTicket(ratings: Rating[] | undefined): Map<number, Rating> {
  return new Map((ratings ?? []).map((r) => [r.ticket_number, r]));
}

/** Pass the ticket's status, so the link appears as soon as the ticket is solved. */
export function useTicketSatisfaction(number: number, status?: string) {
  return useQuery({
    queryKey: satisfactionKeys.ticket(number, status),
    queryFn: () => api<TicketSatisfaction>(`/tickets/${number}/satisfaction`),
  });
}

export function useSurvey(token: string) {
  return useQuery({
    queryKey: satisfactionKeys.survey(token),
    queryFn: () => api<Survey>(`/satisfaction/${encodeURIComponent(token)}`),
    retry: false,
  });
}

export function useRate(token: string) {
  const client = useQueryClient();
  return useMutation({
    mutationFn: (rating: RatingInput) =>
      api<Survey>(`/satisfaction/${encodeURIComponent(token)}`, { method: "PUT", body: JSON.stringify(rating) }),
    onSuccess: (survey) => {
      client.setQueryData(satisfactionKeys.survey(token), survey);
      client.invalidateQueries({ queryKey: ["satisfaction"] });
      client.invalidateQueries({ queryKey: ticketKeys.all });
    },
  });
}
