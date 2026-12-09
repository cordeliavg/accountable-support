import type { Priority, Status } from "../api/types";

const statusClass: Record<Status, string> = {
  New: "status-new",
  Open: "status-open",
  "Waiting on customer": "status-waiting",
  Solved: "status-solved",
};

export function StatusBadge({ status }: { status: Status }) {
  return <span className={`badge ${statusClass[status]}`}>{status}</span>;
}

export function PriorityBadge({ priority }: { priority: Priority }) {
  return (
    <span className={`priority priority-${priority.toLowerCase()}`}>
      <span className="priority-dot" aria-hidden="true" />
      {priority}
    </span>
  );
}
