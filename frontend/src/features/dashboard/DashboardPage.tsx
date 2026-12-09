import { useSearchParams } from "react-router";

import { type DashboardTotals, useDashboard } from "./api";
import { BreachesChart, SatisfactionChart, TimeToTargetChart, VolumeChart } from "./Charts";
import { formatHours } from "./format";
import "./dashboard.css";

export const PERIODS = [4, 13, 26] as const;
const DEFAULT_WEEKS = 13;

export function readWeeks(params: URLSearchParams): number {
  const weeks = Number(params.get("weeks"));
  return (PERIODS as readonly number[]).includes(weeks) ? weeks : DEFAULT_WEEKS;
}

export function DashboardPage() {
  const [params, setParams] = useSearchParams();
  const weeks = readWeeks(params);
  const dashboard = useDashboard(weeks);

  return (
    <div className="page dashboard">
      <header className="page-header">
        <div>
          <h1>Dashboard</h1>
          <p className="muted">How support is going over the last {weeks} weeks</p>
        </div>
        <div className="chip-group" role="group" aria-label="Period">
          {PERIODS.map((p) => (
            <button
              key={p}
              type="button"
              className="chip"
              aria-pressed={p === weeks}
              onClick={() => setParams(p === DEFAULT_WEEKS ? {} : { weeks: String(p) }, { replace: true })}
            >
              {p} weeks
            </button>
          ))}
        </div>
      </header>

      {dashboard.isPending ? (
        <p className="muted" aria-live="polite">
          Loading the dashboard…
        </p>
      ) : dashboard.isError ? (
        <div className="panel empty" role="alert">
          <p>The dashboard couldn't load.</p>
          <p className="muted">{dashboard.error.message}</p>
        </div>
      ) : (
        <>
          <StatTiles totals={dashboard.data.totals} weeks={weeks} />
          <div className="chart-grid">
            <VolumeChart weeks={dashboard.data.weeks} />
            <TimeToTargetChart priorities={dashboard.data.priorities} />
            <BreachesChart weeks={dashboard.data.weeks} />
            <SatisfactionChart weeks={dashboard.data.weeks} available={dashboard.data.satisfaction_available} />
          </div>
        </>
      )}
    </div>
  );
}

function StatTiles({ totals, weeks }: { totals: DashboardTotals; weeks: number }) {
  const tiles = [
    {
      label: `Tickets in ${weeks} weeks`,
      value: totals.created.toLocaleString("en-GB"),
      note: `${totals.solved} solved`,
    },
    {
      label: "Open now",
      value: String(totals.open_now),
      note: `${totals.open_past_target} past a target`,
      alert: totals.open_past_target > 0,
    },
    { label: "Median first reply", value: formatHours(totals.median_first_reply_hours), note: "All priorities" },
    { label: "Median time to solve", value: formatHours(totals.median_solve_hours), note: "All priorities" },
    {
      label: "Satisfaction",
      value: totals.satisfaction === null ? "None yet" : `${totals.satisfaction.toFixed(1)} / 5`,
      note: totals.ratings ? `${totals.ratings} ratings` : "No ratings yet",
    },
  ];
  return (
    <section className="stat-tiles" aria-label="At a glance">
      {tiles.map((tile, i) => (
        <div key={tile.label} className={`panel stat-tile${i === 0 ? " stat-hero" : ""}`}>
          <div className="stat-label">{tile.label}</div>
          <div className="stat-value">{tile.value}</div>
          <div className={`stat-note${tile.alert ? " stat-alert" : ""}`}>{tile.note}</div>
        </div>
      ))}
    </section>
  );
}
