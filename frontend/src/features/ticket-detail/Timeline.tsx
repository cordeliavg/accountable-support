import type { TimelineEvent } from "../../api/ticketDetail";
import { Icon } from "../../components/Icon";
import { formatDateTime, initials, timeAgo } from "../../lib/format";

function When({ iso }: { iso: string }) {
  return (
    <time dateTime={iso} title={formatDateTime(iso)} className="timeline-when">
      {formatDateTime(iso)} · {timeAgo(iso)}
    </time>
  );
}

/** "Riley Brooks changed the status from Open to Solved". */
export function describeChange(event: TimelineEvent): string {
  const who = event.author?.name ?? "The team";
  const { old_value: from, new_value: to } = event;
  switch (event.kind) {
    case "status_change":
      return `${who} changed the status from ${from} to ${to}`;
    case "priority_change":
      return `${who} changed the priority from ${from} to ${to}`;
    case "assignee_change":
      if (to === "Unassigned") return `${who} unassigned the ticket`;
      if (from === "Unassigned") return to === who ? `${who} took the ticket` : `${who} assigned the ticket to ${to}`;
      return `${who} reassigned the ticket from ${from} to ${to}`;
    default:
      return "";
  }
}

const label: Record<"customer_message" | "reply" | "note", string> = {
  customer_message: "Customer",
  reply: "Reply",
  note: "Internal note",
};

function Message({ event, first }: { event: TimelineEvent; first: boolean }) {
  const kind = event.kind as keyof typeof label;
  const name = event.author?.name ?? "The team";
  return (
    <li className={`timeline-item message message-${kind.replace("_", "-")}`} data-kind={event.kind}>
      <span className="message-avatar" aria-hidden="true">
        {kind === "note" ? <Icon name="lock" size={16} /> : initials(name)}
      </span>
      <article className="message-card" aria-label={`${label[kind]} from ${name}`}>
        <header className="message-header">
          <strong>{name}</strong>
          <span className="message-tag">{first ? "Opened the ticket" : label[kind]}</span>
          <When iso={event.created_at} />
        </header>
        <p className="message-body">{event.body}</p>
        {kind === "note" && <p className="message-hint">Only the team sees this</p>}
      </article>
    </li>
  );
}

function Change({ event }: { event: TimelineEvent }) {
  return (
    <li className="timeline-item change" data-kind={event.kind}>
      <span className="change-dot" aria-hidden="true" />
      <p>
        {describeChange(event)} <When iso={event.created_at} />
      </p>
    </li>
  );
}

export function Timeline({ events }: { events: TimelineEvent[] }) {
  return (
    <ol className="timeline" aria-label="Conversation">
      {events.map((event, i) =>
        event.kind === "customer_message" || event.kind === "reply" || event.kind === "note" ? (
          <Message key={event.id} event={event} first={i === 0 && event.kind === "customer_message"} />
        ) : (
          <Change key={event.id} event={event} />
        ),
      )}
    </ol>
  );
}
