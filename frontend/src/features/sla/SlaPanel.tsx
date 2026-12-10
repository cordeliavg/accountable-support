import type { TicketSla } from "../../api/types";
import { formatDateTime } from "../../lib/format";
import { formatTarget, slaState } from "../../lib/sla";
import { CLOCK_NAMES, SlaBadge } from "./SlaBadge";
import { useNow } from "./useNow";

/**
 * Each target, when it's due or was reached, and the time left. The ticket page puts it in a
 * sidebar card titled "SLA targets" (see ticket-sections.tsx).
 */
export function SlaPanel({ sla }: { sla: TicketSla }) {
  const now = useNow();
  return (
    <dl className="sla-panel">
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
  );
}

/** A small flag for the ticket's header when it's past a target, or close to one. */
export function SlaFlag({ sla }: { sla: TicketSla }) {
  const now = useNow();
  const states = [slaState(sla.first_reply, now), slaState(sla.solve, now)];
  if (states.includes("breached")) {
    return (
      <span className="sla sla-breached" data-state="breached">
        <span className="sla-flag" aria-hidden="true" />
        SLA breached
      </span>
    );
  }
  if (states.includes("close")) {
    return (
      <span className="sla sla-close" data-state="close">
        Close to SLA target
      </span>
    );
  }
  return null;
}
