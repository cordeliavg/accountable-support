import { useState } from "react";

import type { Status } from "../../api/types";
import { SCORE_LABELS, useTicketSatisfaction } from "../../api/satisfaction";
import { formatDateTime, timeAgo } from "../../lib/format";
import { Stars } from "./Stars";

/**
 * The customer's rating and the link to their satisfaction page, for the ticket page.
 * No email is sent in this version, so the team can open the link to try it.
 * Shows nothing until the ticket is solved or rated.
 */
export function SatisfactionPanel({ ticketNumber, status }: { ticketNumber: number; status?: Status }) {
  const satisfaction = useTicketSatisfaction(ticketNumber, status);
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

  if (satisfaction.isPending) return null;
  if (data && !data.link && !data.score) return null;

  return (
    <section className="panel side-card satisfaction-panel" aria-labelledby="satisfaction-heading">
      <h2 id="satisfaction-heading" className="side-title">
        Customer satisfaction
      </h2>
      {satisfaction.isError || !data ? (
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
          ) : (
            <p className="muted">The customer hasn't rated this answer yet.</p>
          )}
          {data.link && (
            <div className="satisfaction-link">
              <span className="muted small">The customer's satisfaction page. No email is sent yet, so open it to try it.</span>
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
