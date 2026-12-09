import { useCallback, useEffect, useState } from "react";
import { useSearchParams } from "react-router";

import { ratingsByTicket, useRatings } from "../../api/satisfaction";
import { useTickets } from "../../api/tickets";
import type { SortKey, TicketQuery, TicketSummary } from "../../api/types";
import { Icon } from "../../components/Icon";
import { NewTicketDialog } from "./NewTicketDialog";
import { firstOrderFor, hasFilters, readQuery, writeQuery } from "./query";
import { TicketFilters } from "./TicketFilters";
import { TicketTable } from "./TicketTable";

export function TicketListPage() {
  const [params, setParams] = useSearchParams();
  const query = readQuery(params);
  const tickets = useTickets(query);
  const ratings = useRatings();
  const [adding, setAdding] = useState(false);
  const [added, setAdded] = useState<TicketSummary | null>(null);

  const update = useCallback(
    (next: Partial<TicketQuery>) => {
      setParams((current) => writeQuery({ ...readQuery(current), ...next }), { replace: true });
    },
    [setParams],
  );

  function sortBy(key: SortKey) {
    const order = query.sort === key ? (query.order === "asc" ? "desc" : "asc") : firstOrderFor(key);
    update({ sort: key, order });
  }

  useEffect(() => {
    if (!added) return;
    const timer = setTimeout(() => setAdded(null), 6000);
    return () => clearTimeout(timer);
  }, [added]);

  const count = tickets.data?.length ?? 0;

  return (
    <div className="page">
      <header className="page-header">
        <div>
          <h1>Tickets</h1>
          <p className="muted" aria-live="polite">
            {tickets.isPending
              ? "Loading tickets…"
              : `${count} ${count === 1 ? "ticket" : "tickets"}${hasFilters(query) ? " match" : ""}`}
          </p>
        </div>
        <button type="button" className="button primary" onClick={() => setAdding(true)}>
          <Icon name="plus" size={18} />
          New ticket
        </button>
      </header>

      <section className="panel">
        <TicketFilters
          query={query}
          onChange={update}
          onClear={() => setParams(writeQuery({ sort: query.sort, order: query.order }), { replace: true })}
        />

        {tickets.isError ? (
          <div className="empty" role="alert">
            <h2>Tickets couldn't be loaded</h2>
            <p className="muted">Check that the app is still running, then try again.</p>
            <button type="button" className="button secondary" onClick={() => tickets.refetch()}>
              Try again
            </button>
          </div>
        ) : tickets.data && tickets.data.length === 0 ? (
          <div className="empty">
            <h2>No tickets match</h2>
            <p className="muted">Try a different search or clear the filters.</p>
          </div>
        ) : (
          <TicketTable
            tickets={tickets.data ?? []}
            sort={query.sort}
            order={query.order}
            onSort={sortBy}
            highlight={added?.number}
            ratings={ratingsByTicket(ratings.data)}
          />
        )}
      </section>

      {adding && (
        <NewTicketDialog
          onClose={() => setAdding(false)}
          onCreated={(ticket) => {
            setAdding(false);
            setAdded(ticket);
          }}
        />
      )}

      {added && (
        <div className="toast" role="status">
          Ticket <span className="mono">#{added.number}</span> added for {added.contact.name}.
        </div>
      )}
    </div>
  );
}
