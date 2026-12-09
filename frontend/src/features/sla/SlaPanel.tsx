import type { TicketSla } from "../../api/types";
import { formatDateTime } from "../../lib/format";
import { formatTarget, slaState } from "../../lib/sla";
import { CLOCK_NAMES, SlaBadge } from "./SlaBadge";
import { useNow } from "./useNow";

/**
 * The ticket page's SLA section: each target, when it's due and the time left.
 * Takes the `sla` that comes with every ticket from the API.
 */
export function SlaPanel({ sla }: { sla: TicketSla }) {
  const now = useNow();
  return (
    <section className="sla-panel" aria-labelledby="sla-heading">
      <h2 id="sla-heading">SLA targets</h2>
      <dl>
        {(["first_reply", "solve"] as const).map((key) => {
          const clock = sla[key];
          const state = slaState(clock, now);
          return (
            <div key={key} className="sla-panel-row">
              <dt>
                {CLOCK_NAMES[key]}
                <span className="muted"> within {formatTarget(clock.target_hours)}</span>
              </dt>
              <dd>
                <SlaBadge clock={clock} now={now} />
                <span className="muted sla-due">
                  {clock.done_at
                    ? `${state === "met" ? "Done" : "Done late"} ${formatDateTime(clock.done_at)}`
                    : `Due ${formatDateTime(clock.due_at)}`}
                </span>
              </dd>
            </div>
          );
        })}
      </dl>
    </section>
  );
}
