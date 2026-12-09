import type { ReactNode } from "react";
import {
  Area,
  Bar,
  BarChart,
  CartesianGrid,
  ComposedChart,
  Line,
  LineChart,
  ReferenceLine,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";

import type { PriorityStats, WeekStats } from "./api";
import { formatHours, formatTarget, shareOfTarget, weekLabel } from "./format";

// Brand colors, in the order the brand gives for series side by side. Checked for color-blind separation.
export const SERIES = {
  created: "#118AB2", // Cerulean
  solved: "#06D6A0", // Sea Green
  firstReply: "#118AB2", // Cerulean
  solve: "#F78C6B", // Coral
  satisfaction: "#06D6A0", // Sea Green
} as const;

const AXIS = { fontSize: 12, fill: "#4f6f7a" };
const GRID = "#e3eaec";
const HEIGHT = 260;

/** A chart panel: title, legend, the chart, and the same numbers as a table. */
export function ChartPanel({
  title,
  subtitle,
  legend,
  table,
  children,
  className = "",
}: {
  title: string;
  subtitle: string;
  legend?: { label: string; color: string }[];
  table: ReactNode;
  children: ReactNode;
  className?: string;
}) {
  return (
    <section className={`panel chart-panel ${className}`} aria-label={title}>
      <header className="chart-header">
        <div>
          <h2>{title}</h2>
          <p className="muted">{subtitle}</p>
        </div>
        {legend && (
          <ul className="legend">
            {legend.map((item) => (
              <li key={item.label}>
                <span className="legend-key" style={{ background: item.color }} aria-hidden="true" />
                {item.label}
              </li>
            ))}
          </ul>
        )}
      </header>
      <div className="chart-body">{children}</div>
      <details className="chart-table">
        <summary>Show the numbers</summary>
        {table}
      </details>
    </section>
  );
}

function TooltipBox({ title, rows }: { title: string; rows: { label: string; value: string; color?: string }[] }) {
  return (
    <div className="chart-tooltip">
      <div className="chart-tooltip-title">{title}</div>
      {rows.map((row) => (
        <div key={row.label} className="chart-tooltip-row">
          {row.color && <span className="legend-key" style={{ background: row.color }} aria-hidden="true" />}
          <span>{row.label}</span>
          <strong className="mono">{row.value}</strong>
        </div>
      ))}
    </div>
  );
}

/** A tooltip that shows the hovered row of the chart's data. */
function tip<T>(render: (row: T) => ReactNode) {
  return function TipContent({ active, payload }: { active?: boolean; payload?: readonly { payload?: unknown }[] }) {
    const row = payload?.[0]?.payload as T | undefined;
    return active && row ? render(row) : null;
  };
}

function weekRows(weeks: WeekStats[]) {
  return weeks.map((w) => ({ ...w, label: weekLabel(w.week_start) }));
}

export function VolumeChart({ weeks }: { weeks: WeekStats[] }) {
  const data = weekRows(weeks);
  return (
    <ChartPanel
      title="Ticket volume by week"
      subtitle="Tickets created and solved each week. This week is still in progress."
      className="wide"
      legend={[
        { label: "Created", color: SERIES.created },
        { label: "Solved", color: SERIES.solved },
      ]}
      table={
        <table className="numbers">
          <thead>
            <tr>
              <th>Week of</th>
              <th>Created</th>
              <th>Solved</th>
            </tr>
          </thead>
          <tbody>
            {data.map((w) => (
              <tr key={w.week_start}>
                <td>{w.label}</td>
                <td className="mono">{w.created}</td>
                <td className="mono">{w.solved}</td>
              </tr>
            ))}
          </tbody>
        </table>
      }
    >
      <ResponsiveContainer width="100%" height={HEIGHT} initialDimension={{ width: 800, height: HEIGHT }}>
        <ComposedChart data={data} margin={{ top: 12, right: 16, bottom: 0, left: -12 }}>
          <defs>
            <linearGradient id="createdWash" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor={SERIES.created} stopOpacity={0.16} />
              <stop offset="100%" stopColor={SERIES.created} stopOpacity={0.02} />
            </linearGradient>
          </defs>
          <CartesianGrid vertical={false} stroke={GRID} />
          <XAxis dataKey="label" tick={AXIS} tickLine={false} axisLine={{ stroke: GRID }} />
          <YAxis allowDecimals={false} tick={AXIS} tickLine={false} axisLine={false} />
          <Tooltip
            cursor={{ stroke: "#8aa3ab", strokeWidth: 1 }}
            content={tip((row: (typeof data)[number]) => (
              <TooltipBox
                title={`Week of ${row.label}`}
                rows={[
                  { label: "Created", value: String(row.created), color: SERIES.created },
                  { label: "Solved", value: String(row.solved), color: SERIES.solved },
                ]}
              />
            ))}
          />
          <Area type="monotone" dataKey="created" stroke="none" fill="url(#createdWash)" isAnimationActive={false} />
          <Line
            type="monotone"
            dataKey="created"
            name="Created"
            stroke={SERIES.created}
            strokeWidth={2}
            dot={false}
            activeDot={{ r: 5, stroke: "#fff", strokeWidth: 2 }}
          />
          <Line
            type="monotone"
            dataKey="solved"
            name="Solved"
            stroke={SERIES.solved}
            strokeWidth={2}
            dot={false}
            activeDot={{ r: 5, stroke: "#fff", strokeWidth: 2 }}
          />
        </ComposedChart>
      </ResponsiveContainer>
    </ChartPanel>
  );
}

export function TimeToTargetChart({ priorities }: { priorities: PriorityStats[] }) {
  const data = priorities.map((p) => ({
    ...p,
    firstReplyShare: shareOfTarget(p.median_first_reply_hours, p.first_reply_target_hours),
    solveShare: shareOfTarget(p.median_solve_hours, p.solve_target_hours),
  }));
  const top = Math.max(120, ...data.flatMap((d) => [d.firstReplyShare ?? 0, d.solveShare ?? 0]));
  return (
    <ChartPanel
      title="Median time to first reply and to solve"
      subtitle="By priority, as a share of the target. Under the line is on time."
      legend={[
        { label: "First reply", color: SERIES.firstReply },
        { label: "Solve", color: SERIES.solve },
      ]}
      table={
        <table className="numbers">
          <thead>
            <tr>
              <th>Priority</th>
              <th>Median first reply</th>
              <th>Target</th>
              <th>Median solve</th>
              <th>Target</th>
            </tr>
          </thead>
          <tbody>
            {data.map((p) => (
              <tr key={p.priority}>
                <td>{p.priority}</td>
                <td className="mono">{formatHours(p.median_first_reply_hours)}</td>
                <td className="mono">{formatTarget(p.first_reply_target_hours)}</td>
                <td className="mono">{formatHours(p.median_solve_hours)}</td>
                <td className="mono">{formatTarget(p.solve_target_hours)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      }
    >
      <ResponsiveContainer width="100%" height={HEIGHT} initialDimension={{ width: 520, height: HEIGHT }}>
        <BarChart data={data} barGap={2} barCategoryGap="28%" margin={{ top: 12, right: 16, bottom: 0, left: -8 }}>
          <CartesianGrid vertical={false} stroke={GRID} />
          <XAxis dataKey="priority" tick={AXIS} tickLine={false} axisLine={{ stroke: GRID }} />
          <YAxis
            domain={[0, Math.ceil(top / 50) * 50]}
            ticks={Array.from({ length: Math.ceil(top / 50) + 1 }, (_, i) => i * 50)}
            tickFormatter={(v: number) => `${v}%`}
            tick={AXIS}
            tickLine={false}
            axisLine={false}
          />
          <ReferenceLine
            y={100}
            stroke="#073b4c"
            strokeWidth={1}
            label={{ value: "Target", position: "insideTopRight", fill: "#073b4c", fontSize: 12 }}
          />
          <Tooltip
            cursor={{ fill: "#f5f8f9" }}
            content={tip((row: (typeof data)[number]) => (
              <TooltipBox
                title={row.priority}
                rows={[
                  {
                    label: "First reply",
                    value: `${formatHours(row.median_first_reply_hours)} of ${formatTarget(row.first_reply_target_hours)}`,
                    color: SERIES.firstReply,
                  },
                  {
                    label: "Solve",
                    value: `${formatHours(row.median_solve_hours)} of ${formatTarget(row.solve_target_hours)}`,
                    color: SERIES.solve,
                  },
                ]}
              />
            ))}
          />
          <Bar
            dataKey="firstReplyShare"
            name="First reply"
            fill={SERIES.firstReply}
            radius={[4, 4, 0, 0]}
            maxBarSize={24}
          />
          <Bar dataKey="solveShare" name="Solve" fill={SERIES.solve} radius={[4, 4, 0, 0]} maxBarSize={24} />
        </BarChart>
      </ResponsiveContainer>
    </ChartPanel>
  );
}

export function BreachesChart({ weeks }: { weeks: WeekStats[] }) {
  const data = weekRows(weeks);
  return (
    <ChartPanel
      title="SLA breaches by week"
      subtitle="Tickets that missed a target, by the week they came in"
      legend={[
        { label: "First reply", color: SERIES.firstReply },
        { label: "Solve", color: SERIES.solve },
      ]}
      table={
        <table className="numbers">
          <thead>
            <tr>
              <th>Week of</th>
              <th>First reply missed</th>
              <th>Solve missed</th>
            </tr>
          </thead>
          <tbody>
            {data.map((w) => (
              <tr key={w.week_start}>
                <td>{w.label}</td>
                <td className="mono">{w.first_reply_breaches}</td>
                <td className="mono">{w.solve_breaches}</td>
              </tr>
            ))}
          </tbody>
        </table>
      }
    >
      <ResponsiveContainer width="100%" height={HEIGHT} initialDimension={{ width: 520, height: HEIGHT }}>
        <BarChart data={data} barGap={2} barCategoryGap="22%" margin={{ top: 12, right: 16, bottom: 0, left: -12 }}>
          <CartesianGrid vertical={false} stroke={GRID} />
          <XAxis dataKey="label" tick={AXIS} tickLine={false} axisLine={{ stroke: GRID }} interval="preserveStartEnd" />
          <YAxis allowDecimals={false} tick={AXIS} tickLine={false} axisLine={false} />
          <Tooltip
            cursor={{ fill: "#f5f8f9" }}
            content={tip((row: (typeof data)[number]) => (
              <TooltipBox
                title={`Week of ${row.label}`}
                rows={[
                  {
                    label: "First reply missed",
                    value: String(row.first_reply_breaches),
                    color: SERIES.firstReply,
                  },
                  { label: "Solve missed", value: String(row.solve_breaches), color: SERIES.solve },
                ]}
              />
            ))}
          />
          <Bar
            dataKey="first_reply_breaches"
            name="First reply"
            fill={SERIES.firstReply}
            radius={[4, 4, 0, 0]}
            maxBarSize={14}
          />
          <Bar dataKey="solve_breaches" name="Solve" fill={SERIES.solve} radius={[4, 4, 0, 0]} maxBarSize={14} />
        </BarChart>
      </ResponsiveContainer>
    </ChartPanel>
  );
}

export function SatisfactionChart({ weeks, available }: { weeks: WeekStats[]; available: boolean }) {
  const data = weekRows(weeks);
  const rated = data.some((w) => w.satisfaction !== null);
  return (
    <ChartPanel
      title="Satisfaction over time"
      subtitle="Average customer rating each week, out of 5"
      className="wide"
      table={
        <table className="numbers">
          <thead>
            <tr>
              <th>Week of</th>
              <th>Average rating</th>
              <th>Ratings</th>
            </tr>
          </thead>
          <tbody>
            {data.map((w) => (
              <tr key={w.week_start}>
                <td>{w.label}</td>
                <td className="mono">{w.satisfaction === null ? "None" : w.satisfaction.toFixed(1)}</td>
                <td className="mono">{w.ratings}</td>
              </tr>
            ))}
          </tbody>
        </table>
      }
    >
      {rated ? (
        <ResponsiveContainer width="100%" height={HEIGHT} initialDimension={{ width: 800, height: HEIGHT }}>
          <LineChart data={data} margin={{ top: 12, right: 16, bottom: 0, left: -12 }}>
            <CartesianGrid vertical={false} stroke={GRID} />
            <XAxis dataKey="label" tick={AXIS} tickLine={false} axisLine={{ stroke: GRID }} />
            <YAxis domain={[1, 5]} ticks={[1, 2, 3, 4, 5]} tick={AXIS} tickLine={false} axisLine={false} />
            <Tooltip
              cursor={{ stroke: "#8aa3ab", strokeWidth: 1 }}
              content={tip((row: (typeof data)[number]) => (
                <TooltipBox
                  title={`Week of ${row.label}`}
                  rows={[
                    {
                      label: "Average rating",
                      value: row.satisfaction?.toFixed(1) ?? "None",
                      color: SERIES.satisfaction,
                    },
                    { label: "Ratings", value: String(row.ratings) },
                  ]}
                />
              ))}
            />
            <Line
              type="monotone"
              dataKey="satisfaction"
              stroke={SERIES.satisfaction}
              strokeWidth={2}
              connectNulls
              dot={{ r: 4, fill: SERIES.satisfaction, stroke: "#fff", strokeWidth: 2 }}
              activeDot={{ r: 6, stroke: "#fff", strokeWidth: 2 }}
            />
          </LineChart>
        </ResponsiveContainer>
      ) : (
        <div className="chart-empty">
          <p>No ratings yet</p>
          <p className="muted">
            {available
              ? "Ratings will show here once customers rate their solved tickets."
              : "Ratings will show here once customers can rate their solved tickets."}
          </p>
        </div>
      )}
    </ChartPanel>
  );
}
