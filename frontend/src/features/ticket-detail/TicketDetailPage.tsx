import { useEffect } from "react";
import { Link, useLocation, useParams } from "react-router";

import { ApiError } from "../../api/client";
import { useTicket, useTimeline } from "../../api/ticketDetail";
import type { TicketSummary } from "../../api/types";
import { PriorityBadge, StatusBadge } from "../../components/Badge";
import { Icon } from "../../components/Icon";
import { formatDateTime, timeAgo } from "../../lib/format";
import { Composer } from "./Composer";
import { sectionsFor, ticketSections, type TicketSection } from "./sections";
import { Timeline } from "./Timeline";
import { TicketDetails, TicketProperties } from "./TicketSidebar";
import "./ticket-detail.css";

function BackLink() {
  // The list passes its search and filters along, so going back keeps them.
  const from = (useLocation().state as { from?: string } | null)?.from ?? "";
  return (
    <Link to={`/tickets${from}`} className="back-link">
      <Icon name="back" size={18} />
      All tickets
    </Link>
  );
}

function Sections({ list, ticket }: { list: TicketSection[]; ticket: TicketSummary }) {
  return list.map(({ id, title, Component }) =>
    title ? (
      <section key={id} className="panel side-card" aria-label={title}>
        <h2 className="side-title">{title}</h2>
        <Component ticket={ticket} />
      </section>
    ) : (
      <Component key={id} ticket={ticket} />
    ),
  );
}

export function TicketDetailPage({ sections = ticketSections }: { sections?: TicketSection[] }) {
  const number = Number(useParams().number);
  const ticket = useTicket(number);
  const timeline = useTimeline(number);

  useEffect(() => {
    if (ticket.data) document.title = `#${ticket.data.number} ${ticket.data.subject} · Accountable Support`;
    return () => {
      document.title = "Accountable Support";
    };
  }, [ticket.data]);

  if (ticket.isPending) {
    return (
      <div className="page">
        <BackLink />
        <p className="muted">Loading the ticket…</p>
      </div>
    );
  }

  if (ticket.isError) {
    const missing = ticket.error instanceof ApiError && ticket.error.status === 404;
    return (
      <div className="page">
        <BackLink />
        <div className="panel empty" role="alert">
          <h1>{missing ? `There's no ticket ${Number.isFinite(number) ? number : ""}` : "The ticket couldn't be loaded"}</h1>
          <p className="muted">
            {missing ? "Check the number, or find it in the ticket list." : "Check that the app is still running."}
          </p>
          {!missing && (
            <button type="button" className="button secondary" onClick={() => ticket.refetch()}>
              Try again
            </button>
          )}
        </div>
      </div>
    );
  }

  const t = ticket.data;
  return (
    <div className="page ticket-page">
      <BackLink />
      <header className="ticket-header">
        <p className="ticket-number mono">#{t.number}</p>
        <h1>{t.subject}</h1>
        <div className="ticket-meta">
          <StatusBadge status={t.status} />
          <PriorityBadge priority={t.priority} />
          <span className="muted">
            {t.contact.name}, {t.organization.name} · opened{" "}
            <time dateTime={t.created_at} title={formatDateTime(t.created_at)}>
              {timeAgo(t.created_at)}
            </time>
          </span>
          <Sections list={sectionsFor("header", sections)} ticket={t} />
        </div>
      </header>

      <div className="ticket-columns">
        <div className="ticket-main">
          <section className="panel conversation">
            {timeline.isError ? (
              <div className="empty" role="alert">
                <h2>The conversation couldn't be loaded</h2>
                <button type="button" className="button secondary" onClick={() => timeline.refetch()}>
                  Try again
                </button>
              </div>
            ) : timeline.data ? (
              <Timeline events={timeline.data} />
            ) : (
              <p className="muted">Loading the conversation…</p>
            )}
          </section>
          <Composer key={t.number} ticket={t} />
          <Sections list={sectionsFor("main", sections)} ticket={t} />
        </div>
        <aside className="ticket-side" aria-label="Ticket details">
          <TicketProperties ticket={t} />
          <TicketDetails ticket={t} />
          <Sections list={sectionsFor("sidebar", sections)} ticket={t} />
        </aside>
      </div>
    </div>
  );
}
