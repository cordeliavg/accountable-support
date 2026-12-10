import {
  PRIORITIES,
  STATUSES,
  type Priority,
  type SortKey,
  type SortOrder,
  type Status,
  type TicketQuery,
} from "../../api/types";

const SORT_KEYS: SortKey[] = [
  "number",
  "subject",
  "customer",
  "organization",
  "priority",
  "status",
  "assignee",
  "created_at",
  "updated_at",
];

export const DEFAULT_SORT: { sort: SortKey; order: SortOrder } = { sort: "created_at", order: "desc" };

/** Reads the list's search, filters and sort from the address bar, so they survive a refresh. */
export function readQuery(params: URLSearchParams): Required<Pick<TicketQuery, "sort" | "order">> & TicketQuery {
  const sort = params.get("sort") as SortKey | null;
  const order = params.get("order");
  return {
    q: params.get("q") ?? "",
    status: params.getAll("status").filter((s): s is Status => (STATUSES as readonly string[]).includes(s)),
    priority: params.getAll("priority").filter((p): p is Priority => (PRIORITIES as readonly string[]).includes(p)),
    organizationId: params
      .getAll("org")
      .map(Number)
      .filter((n) => Number.isInteger(n) && n > 0),
    assignee: params.getAll("assignee").filter((a) => a === "unassigned" || /^\d+$/.test(a)),
    breached: params.get("breached") === "1",
    sort: sort && SORT_KEYS.includes(sort) ? sort : DEFAULT_SORT.sort,
    order: order === "asc" || order === "desc" ? order : DEFAULT_SORT.order,
  };
}

export function writeQuery(query: TicketQuery): URLSearchParams {
  const params = new URLSearchParams();
  if (query.q) params.set("q", query.q);
  query.status?.forEach((s) => params.append("status", s));
  query.priority?.forEach((p) => params.append("priority", p));
  query.organizationId?.forEach((id) => params.append("org", String(id)));
  query.assignee?.forEach((a) => params.append("assignee", a));
  if (query.breached) params.set("breached", "1");
  if (query.sort && (query.sort !== DEFAULT_SORT.sort || query.order !== DEFAULT_SORT.order)) {
    params.set("sort", query.sort);
    params.set("order", query.order ?? "asc");
  }
  return params;
}

export function hasFilters(query: TicketQuery): boolean {
  return Boolean(
    query.q ||
      query.status?.length ||
      query.priority?.length ||
      query.organizationId?.length ||
      query.assignee?.length ||
      query.breached,
  );
}

/** Text columns start A to Z; dates, priority and number start with the newest or most urgent. */
export function firstOrderFor(sort: SortKey): SortOrder {
  return ["created_at", "updated_at", "priority", "number"].includes(sort) ? "desc" : "asc";
}
