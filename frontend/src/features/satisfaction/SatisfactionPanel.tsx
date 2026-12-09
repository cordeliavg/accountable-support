import { useState } from "react";

import { SCORE_LABELS, useTicketSatisfaction } from "../../api/satisfaction";
import { formatDateTime, timeAgo } from "../../lib/format";
import { Stars } from "./Stars";

/**
 * The customer's rating and the link to their satisfaction page, for the ticket page.
 * No email is sent in this version, so the team can open the link to try it.
 */
export function SatisfactionPanel({ ticketNumber }: { ticketNumber: number }) {
  const satisfaction = useTicketSatisfaction(ticketNumber);
  const [copied, setCopied] = useState(false);
  const data = satisfaction.data;

  async function copy(url: string) {
    try {
      await navigator.clipboard.writeText(url);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      setCopied(false);
    }
  }

  return (
    <section className="panel satisfaction-panel" aria-labelledby="satisfaction-heading">
      <h2 id="satisfaction-heading">Customer satisfaction</h2>
      {satisfaction.isPending ? (
        <p className="muted">Loading…</p>
      ) : satisfaction.isError || !data ? (
        <p className="muted">The rating couldn't be loaded.</p>
      ) : (
        <>
          {data.score ? (
            <div className="satisfaction-rating">
              <div className="satisfaction-score">
                <Stars score={data.score} />
                <strong>{SCORE_LABELS[data.score]}</strong>
              </div>
              {data.comment && <blockquote className="satisfaction-comment">{data.comment}</blockquote>}
              {data.rated_at && (
                <p className="muted small">
                  Rated <time dateTime={data.rated_at} title={formatDateTime(data.rated_at)}>{timeAgo(data.rated_at)}</time>
                </p>
              )}
            </div>
          ) : data.link ? (
            <p className="muted">The customer hasn't rated this answer yet.</p>
          ) : (
            <p className="muted">The customer can rate the answer once the ticket is solved.</p>
          )}
          {data.link && (
            <div className="satisfaction-link">
              <span className="muted small">Satisfaction page for the customer</span>
              <div className="satisfaction-link-actions">
                <a href={data.link} target="_blank" rel="noreferrer" className="button secondary">
                  Open the page
                </a>
                <button
                  type="button"
                  className="link-button"
                  onClick={() => copy(new URL(data.link!, window.location.origin).toString())}
                >
                  {copied ? "Link copied" : "Copy link"}
                </button>
              </div>
            </div>
          )}
        </>
      )}
    </section>
  );
}
