import { keepPreviousData, useQuery } from "@tanstack/react-query";

import { api, queryString } from "../../api/client";
import type { Priority } from "../../api/types";

export interface WeekStats {
  /** Monday of the week, as YYYY-MM-DD in UTC. */
  week_start: string;
  created: number;
  solved: number;
  first_reply_breaches: number;
  solve_breaches: number;
  ratings: number;
  satisfaction: number | null;
}

export interface PriorityStats {
  priority: Priority;
  first_reply_target_hours: number;
  solve_target_hours: number;
  answered: number;
  solved: number;
  median_first_reply_hours: number | null;
  median_solve_hours: number | null;
}

export interface DashboardTotals {
  created: number;
  solved: number;
  open_now: number;
  open_past_target: number;
  first_reply_breaches: number;
  solve_breaches: number;
  median_first_reply_hours: number | null;
  median_solve_hours: number | null;
  ratings: number;
  satisfaction: number | null;
}

export interface Dashboard {
  generated_at: string;
  weeks: WeekStats[];
  priorities: PriorityStats[];
  totals: DashboardTotals;
  satisfaction_available: boolean;
}

export const dashboardKeys = {
  // Under "tickets", so anything that changes a ticket refreshes the dashboard too.
  weeks: (weeks: number) => ["tickets", "dashboard", weeks] as const,
};

export function useDashboard(weeks: number) {
  return useQuery({
    queryKey: dashboardKeys.weeks(weeks),
    queryFn: () => api<Dashboard>(`/dashboard${queryString({ weeks })}`),
    placeholderData: keepPreviousData,
  });
}
