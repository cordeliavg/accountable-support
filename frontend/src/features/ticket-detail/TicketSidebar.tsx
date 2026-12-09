import { useId } from "react";

import { useChangeTicket, type TicketChange } from "../../api/ticketDetail";
import { useAgents } from "../../api/tickets";
import { PRIORITIES, STATUSES, type Priority, type Status, type TicketSummary } from "../../api/types";
import { formatDateTime } from "../../lib/format";

export function TicketProperties({ ticket }: { ticket: TicketSummary }) {
  const id = useId();
  const agents = useAgents();
  const change = useChangeTicket(ticket.number);
  const save = (value: TicketChange) => change.mutate(value);

  return (
    <section className="panel side-card" aria-labelledby={`${id}-title`}>
      <h2 id={`${id}-title`} className="side-title">
        Ticket
      </h2>
      <div className="field">
        <label htmlFor={`${id}-status`}>Status</label>
        <select
          id={`${id}-status`}
          value={ticket.status}
          disabled={change.isPending}
          onChange={(e) => save({ status: e.target.value as Status })}
        >
          {STATUSES.map((s) => (
            <option key={s}>{s}</option>
          ))}
        </select>
      </div>
      <div className="field">
        <label htmlFor={`${id}-priority`}>Priority</label>
        <select
          id={`${id}-priority`}
          value={ticket.priority}
          disabled={change.isPending}
          onChange={(e) => save({ priority: e.target.value as Priority })}
        >
          {PRIORITIES.map((p) => (
            <option key={p}>{p}</option>
          ))}
        </select>
      </div>
      <div className="field">
        <label htmlFor={`${id}-assignee`}>Assignee</label>
        <select
          id={`${id}-assignee`}
          value={ticket.assignee?.id ?? ""}
          disabled={change.isPending}
          onChange={(e) => save({ assignee_id: e.target.value ? Number(e.target.value) : null })}
        >
          <option value="">Unassigned</option>
          {agents.data?.map((a) => (
            <option key={a.id} value={a.id}>
              {a.name}
            </option>
          ))}
        </select>
      </div>
      {change.isError && (
        <p className="form-error" role="alert">
          That change wasn't saved: {change.error.message}
        </p>
      )}
    </section>
  );
}

function Moment({ label, iso, empty }: { label: string; iso: string | null; empty: string }) {
  return (
    <>
      <dt>{label}</dt>
      <dd>{iso ? <time dateTime={iso}>{formatDateTime(iso)}</time> : <span className="muted">{empty}</span>}</dd>
    </>
  );
}

export function TicketDetails({ ticket }: { ticket: TicketSummary }) {
  const id = useId();
  return (
    <section className="panel side-card" aria-labelledby={`${id}-title`}>
      <h2 id={`${id}-title`} className="side-title">
        Customer
      </h2>
      <div className="customer">
        <strong>{ticket.contact.name}</strong>
        <span className="muted">{ticket.organization.name}</span>
        <a href={`mailto:${ticket.contact.email}`} className="customer-email">
          {ticket.contact.email}
        </a>
      </div>
      <dl className="moments">
        <Moment label="Created" iso={ticket.created_at} empty="" />
        <Moment label="First answered" iso={ticket.first_answered_at} empty="Not yet" />
        <Moment label="Solved" iso={ticket.solved_at} empty="Not yet" />
      </dl>
    </section>
  );
}
