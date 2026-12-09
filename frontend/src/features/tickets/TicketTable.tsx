import { Link, useLocation, useNavigate } from "react-router";

import type { SortKey, SortOrder, TicketSummary } from "../../api/types";
import { PriorityBadge, StatusBadge } from "../../components/Badge";
import { Icon } from "../../components/Icon";
import { formatDateTime, initials, timeAgo } from "../../lib/format";

interface Props {
  tickets: TicketSummary[];
  sort: SortKey;
  order: SortOrder;
  onSort: (sort: SortKey) => void;
  highlight?: number | null;
}

const COLUMNS: { key: SortKey; label: string; className?: string }[] = [
  { key: "number", label: "#", className: "col-number" },
  { key: "subject", label: "Subject", className: "col-subject" },
  { key: "customer", label: "Customer" },
  { key: "organization", label: "Organization" },
  { key: "priority", label: "Priority" },
  { key: "status", label: "Status" },
  { key: "assignee", label: "Assignee" },
  { key: "created_at", label: "Created" },
  { key: "updated_at", label: "Updated" },
];

function SortHeader({ column, sort, order, onSort }: { column: (typeof COLUMNS)[number] } & Omit<Props, "tickets">) {
  const active = sort === column.key;
  const ariaSort = active ? (order === "asc" ? "ascending" : "descending") : "none";
  return (
    <th scope="col" aria-sort={ariaSort} className={column.className}>
      <button type="button" className={`sort ${active ? "sort-active" : ""}`} onClick={() => onSort(column.key)}>
        {column.label}
        <Icon name={active ? (order === "asc" ? "sortUp" : "sortDown") : "sortNone"} size={14} />
      </button>
    </th>
  );
}

function When({ iso }: { iso: string }) {
  return (
    <time dateTime={iso} title={formatDateTime(iso)}>
      {timeAgo(iso)}
    </time>
  );
}

export function TicketTable({ tickets, sort, order, onSort, highlight }: Props) {
  const navigate = useNavigate();
  // The ticket page uses this to go back to the list with the same search and filters.
  const from = useLocation().search;
  const open = (number: number) => navigate(`/tickets/${number}`, { state: { from } });

  return (
    <div className="table-wrap">
      <table className="tickets">
        <thead>
          <tr>
            {COLUMNS.map((column) => (
              <SortHeader key={column.key} column={column} sort={sort} order={order} onSort={onSort} />
            ))}
          </tr>
        </thead>
        <tbody>
          {tickets.map((t) => (
            <tr
              key={t.number}
              className={`row-link${highlight === t.number ? " row-new" : ""}`}
              onClick={(e) => {
                // Let people select text in a row without opening the ticket.
                if (!window.getSelection()?.toString() && !(e.target as HTMLElement).closest("a")) open(t.number);
              }}
            >
              <td className="col-number mono">{t.number}</td>
              <td className="col-subject">
                <Link to={`/tickets/${t.number}`} state={{ from }} className="subject-link">
                  {t.subject}
                </Link>
              </td>
              <td className="nowrap">{t.contact.name}</td>
              <td className="muted">{t.organization.name}</td>
              <td>
                <PriorityBadge priority={t.priority} />
              </td>
              <td>
                <StatusBadge status={t.status} />
              </td>
              <td>
                {t.assignee ? (
                  <span className="assignee">
                    <span className="avatar" aria-hidden="true">
                      {initials(t.assignee.name)}
                    </span>
                    {t.assignee.name}
                  </span>
                ) : (
                  <span className="muted">Unassigned</span>
                )}
              </td>
              <td className="nowrap">
                <When iso={t.created_at} />
              </td>
              <td className="nowrap">
                <When iso={t.updated_at} />
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
