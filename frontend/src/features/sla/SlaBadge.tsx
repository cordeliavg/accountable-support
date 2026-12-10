import type { SlaClock, SlaState, TicketSla } from "../../api/types";
import { formatDateTime } from "../../lib/format";
import { formatTarget, slaLabel, slaState } from "../../lib/sla";
import "./sla.css";

export const CLOCK_NAMES = { first_reply: "First reply", solve: "Solve" } as const;

function describe(clock: SlaClock, state: SlaState): string {
  const target = `Target ${formatTarget(clock.target_hours)}, due ${formatDateTime(clock.due_at)}`;
  if (!clock.done_at) return target;
  return `${target}. Reached ${formatDateTime(clock.done_at)}${state === "met" ? "" : ", after the target"}`;
}

/** One target's state: time left, how far over, or met. Close is marked, breached is flagged. */
export function SlaBadge({ clock, now }: { clock: SlaClock; now: Date }) {
  const state = slaState(clock, now);
  return (
    <span className={`sla sla-${state}`} title={describe(clock, state)} data-state={state}>
      {state === "breached" && <span className="sla-flag" aria-hidden="true" />}
      {slaLabel(clock, now)}
    </span>
  );
}

/** Both targets, stacked, for the ticket list. */
export function SlaCell({ sla, now }: { sla: TicketSla; now: Date }) {
  return (
    <div className="sla-cell">
      {(["first_reply", "solve"] as const).map((key) => (
        <div key={key} className="sla-line">
          <span className="sla-name">{key === "first_reply" ? "Reply" : "Solve"}</span>
          <span className="visually-hidden">{CLOCK_NAMES[key]}: </span>
          <SlaBadge clock={sla[key]} now={now} />
        </div>
      ))}
    </div>
  );
}
