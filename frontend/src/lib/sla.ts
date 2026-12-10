import type { SlaClock, SlaState } from "../api/types";

const MINUTE = 60_000;
const HOUR = 60 * MINUTE;
const DAY = 24 * HOUR;

/**
 * A clock's state at `now`. The backend works it out when the ticket is fetched; this keeps it
 * right while the page stays open, from the same due and close times.
 */
export function slaState(clock: SlaClock, now: Date = new Date()): SlaState {
  if (clock.done_at) return new Date(clock.done_at) <= new Date(clock.due_at) ? "met" : "breached";
  const time = now.getTime();
  if (time >= new Date(clock.due_at).getTime()) return "breached";
  if (time >= new Date(clock.close_at).getTime()) return "close";
  return "running";
}

/** "45 min", "2 hr 20 min", "5 hr", "2 d 4 hr". Minutes only matter under 3 hours. */
export function formatDuration(ms: number): string {
  const minutes = Math.max(1, Math.round(Math.abs(ms) / MINUTE));
  if (minutes < 60) return `${minutes} min`;
  if (minutes < DAY / MINUTE) {
    if (minutes >= 180) return `${Math.round(minutes / 60)} hr`;
    const h = Math.floor(minutes / 60);
    const m = minutes % 60;
    return m ? `${h} hr ${m} min` : `${h} hr`;
  }
  const d = Math.floor(minutes / (DAY / MINUTE));
  const h = Math.round((minutes % (DAY / MINUTE)) / 60);
  if (h === 24) return `${d + 1} d`;
  return h ? `${d} d ${h} hr` : `${d} d`;
}

/** "1 hour", "4 hours", "1 day", "3 days", "1 week". */
export function formatTarget(hours: number): string {
  if (hours % 168 === 0) return hours === 168 ? "1 week" : `${hours / 168} weeks`;
  if (hours % 24 === 0) return hours === 24 ? "1 day" : `${hours / 24} days`;
  return hours === 1 ? "1 hour" : `${hours} hours`;
}

/** What a clock shows: the time left, how far past the target it is, or that it was met. */
export function slaLabel(clock: SlaClock, now: Date = new Date()): string {
  const state = slaState(clock, now);
  const due = new Date(clock.due_at).getTime();
  if (clock.done_at) {
    return state === "met" ? "Met" : `Late by ${formatDuration(new Date(clock.done_at).getTime() - due)}`;
  }
  const left = due - now.getTime();
  return left > 0 ? `${formatDuration(left)} left` : `${formatDuration(left)} over`;
}
