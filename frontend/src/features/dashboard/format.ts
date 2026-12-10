const dayMonth = new Intl.DateTimeFormat("en-GB", { day: "numeric", month: "short", timeZone: "UTC" });

/** "14 Sep" for the Monday a week starts on. */
export function weekLabel(weekStart: string): string {
  return dayMonth.format(new Date(`${weekStart}T00:00:00Z`));
}

/** "34 min", "4.4 hr", "3.1 days". */
export function formatHours(hours: number | null): string {
  if (hours === null) return "No data";
  if (hours < 1) return `${Math.max(1, Math.round(hours * 60))} min`;
  if (hours < 48) return `${trim(hours)} hr`;
  return `${trim(hours / 24)} days`;
}

/** Targets are whole numbers: "1 hr", "1 day", "1 week". */
export function formatTarget(hours: number): string {
  if (hours === 168) return "1 week";
  if (hours >= 24 && hours % 24 === 0) return hours === 24 ? "1 day" : `${hours / 24} days`;
  return `${hours} hr`;
}

function trim(value: number): string {
  return value >= 10 ? String(Math.round(value)) : value.toFixed(1).replace(/\.0$/, "");
}

/** Median as a share of its target, as a whole percentage. */
export function shareOfTarget(median: number | null, target: number): number | null {
  return median === null ? null : Math.round((median / target) * 100);
}
