import { useCallback, useMemo, useState, type ReactNode } from "react";
import { useSearchParams } from "react-router-dom";
import { useSetSearchParam } from "@/lib/searchParams";
import type { DrillRow, Flow } from "@/lib/types";
import type { TabProps } from "./AnalyticsPage";
import { Chart, type Palette } from "./Chart";
import { RowDialog } from "./DrillDown";
import type { ChartOption } from "./echarts";
import { Tile, days, percent } from "./KpiTiles";
import { useFlow } from "./useAnalytics";

// TT-018: where the work spends its time. Everything comes from one /analytics/flow call, built
// from the moves in the history; every number opens the tasks behind it.

const dayLabel = (iso: string) => new Date(`${iso}T00:00:00`).toLocaleDateString(undefined, { month: "short", day: "numeric" });
const GRID = { left: 48, right: 16, top: 16, bottom: 28 };
const tooltip = (p: Palette) => ({ backgroundColor: p.surface, borderColor: p.line, textStyle: { color: p.ink } });

function Card({ title, hint, children }: { title: string; hint: string; children: ReactNode }) {
  return (
    <section className="rounded-card border border-line bg-surface p-4">
      <h3 className="text-base font-semibold">{title}</h3>
      <p className="mb-2 text-xs text-ink-soft">{hint}</p>
      {children}
    </section>
  );
}

export default function FlowTab({ project, filters, onPick, drill }: TabProps) {
  const [params] = useSearchParams();
  const setParam = useSetSearchParam();
  const review = Number(params.get("review")) || undefined;
  const { data: flow, error } = useFlow(project, filters, review);
  if (error) return <p className="text-prio-urgent">Couldn't load the flow numbers: {String(error.message)}</p>;
  if (!flow) return <p className="text-ink-soft">Loading…</p>;
  const last = `last ${filters.period} days`;
  const r = flow.reviewed;
  const s = flow.sent_back;
  const pickReview = (id: string) => setParam("review", id);
  return (
    <div className="flex flex-col gap-4">
      <div className="flex flex-wrap items-end gap-3">
        <label className="flex items-center gap-1.5 text-xs text-ink-soft">
          Review column
          <select
            value={flow.review_column_id ?? ""}
            onChange={(e) => pickReview(e.target.value)}
            className="rounded-chip border border-line bg-surface px-2.5 py-1.5 outline-none focus:border-accent"
          >
            {flow.review_column_id === null && <option value="">Pick a column</option>}
            {flow.columns
              .filter((c) => c.board_id !== null)
              .map((c) => (
                <option key={c.column_id} value={c.column_id}>
                  {c.name}
                  {new Set(flow.columns.map((x) => x.board_id)).size > 2 ? ` (${c.board_name})` : ""}
                </option>
              ))}
          </select>
        </label>
      </div>
      <div className="grid grid-cols-2 gap-3 md:grid-cols-4">
        <Tile
          name="Reviewed"
          value={r ? r.count : "–"}
          note={r ? `median ${days(r.median_days)} in ${flow.review_column_name}, ${last}` : "pick a review column"}
          onClick={() =>
            r && onPick({ kpi: "reviewed", review: flow.review_column_id ?? undefined, label: `Reviewed in ${flow.review_column_name}, ${last}` })
          }
        />
        <Tile
          name="Sent back"
          value={s.tasks}
          note={`tasks moved to an earlier column (${s.moves} moves), ${last}`}
          tone={s.tasks ? "danger" : undefined}
          onClick={() => onPick({ kpi: "sent_back", label: `Moves back to an earlier column, ${last}` })}
        />
        <Tile
          name="Rework rate"
          value={percent(s.rate)}
          note={`sent back of ${s.done} tasks done`}
          onClick={() => onPick({ kpi: "sent_back", label: `Moves back to an earlier column, ${last}` })}
        />
        <Tile
          name="Open tasks"
          value={flow.open_total}
          note="by age below"
          onClick={() => onPick({ kpi: "oldest_open", label: "Open tasks, oldest first" })}
        />
      </div>
      {drill}
      <ColumnTable flow={flow} last={last} onPick={onPick} />
      <FlowCharts project={project} flow={flow} onPick={onPick} />
    </div>
  );
}

function ColumnTable({ flow, last, onPick }: { flow: Flow; last: string; onPick: TabProps["onPick"] }) {
  const widest = Math.max(1, ...flow.columns.map((c) => c.p85_days ?? 0));
  return (
    <Card title="Time in each column" hint={`Days the tasks finished in the ${last} spent in each column (median, 85th percentile), and who waits there now.`}>
      <div className="overflow-x-auto">
        <table aria-label="Time in each column" className="w-full text-left text-sm">
          <thead className="text-xs text-ink-soft">
            <tr>
              <th className="py-1 font-medium">Column</th>
              <th className="py-1 font-medium">Median</th>
              <th className="py-1 font-medium">85%</th>
              <th className="w-1/3 py-1 font-medium" aria-hidden />
              <th className="py-1 font-medium">Finished</th>
              <th className="py-1 font-medium">Now</th>
            </tr>
          </thead>
          <tbody>
            {flow.columns.map((c) => (
              <tr key={c.column_id} className="border-t border-line/60">
                <th scope="row" className="py-1.5 font-medium">
                  {c.name}
                  {c.is_done && <span className="ml-1 text-xs text-ink-soft">(done)</span>}
                </th>
                <td>{days(c.median_days)}</td>
                <td>{days(c.p85_days)}</td>
                <td aria-hidden>
                  <div className="relative h-2 rounded-full bg-surface-2">
                    <div className="absolute inset-y-0 left-0 rounded-full bg-accent/40" style={{ width: `${(100 * (c.p85_days ?? 0)) / widest}%` }} />
                    <div className="absolute inset-y-0 left-0 rounded-full bg-accent" style={{ width: `${(100 * (c.median_days ?? 0)) / widest}%` }} />
                  </div>
                </td>
                <td>
                  <button
                    disabled={!c.count}
                    onClick={() => onPick({ kpi: "time_in_column", column: c.column_id, label: `Time in ${c.name}, ${last}` })}
                    className="rounded-chip px-1.5 py-0.5 hover:bg-surface-2 disabled:text-ink-soft"
                  >
                    {c.count} tasks
                  </button>
                </td>
                <td>
                  <button
                    disabled={!c.waiting}
                    onClick={() => onPick({ kpi: "waiting_now", column: c.column_id, label: `Waiting in ${c.name} now` })}
                    className="rounded-chip px-1.5 py-0.5 hover:bg-surface-2 disabled:text-ink-soft"
                  >
                    {c.waiting} waiting
                  </button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </Card>
  );
}

function FlowCharts({ project, flow, onPick }: { project: string; flow: Flow; onPick: TabProps["onPick"] }) {
  const [dot, setDot] = useState<DrillRow | null>(null);
  const cf = flow.cumulative_flow;
  const scatter = flow.cycle_scatter;

  const cumulative = useCallback(
    (p: Palette): ChartOption => {
      const shades = [p.ok, p.accent, p.claude, p.prio.high, p.prio.urgent, p.prio.low, p.soft];
      return {
        textStyle: { color: p.soft, fontFamily: "inherit" },
        grid: { ...GRID, top: 32 },
        tooltip: { trigger: "axis", ...tooltip(p) },
        legend: { top: 0, right: 0, textStyle: { color: p.soft } },
        xAxis: { type: "category", boundaryGap: false, data: cf.points.map((pt) => dayLabel(pt.day)), axisLabel: { color: p.soft } },
        yAxis: { type: "value", minInterval: 1, splitLine: { lineStyle: { color: p.line } }, axisLabel: { color: p.soft } },
        series: cf.columns.map((c, i) => ({
          name: c.name,
          type: "line",
          stack: "flow",
          areaStyle: { opacity: 0.6 },
          symbol: "none",
          lineStyle: { width: 1 },
          color: shades[i % shades.length],
          data: cf.points.map((pt) => pt.counts[i]),
        })),
      };
    },
    [cf],
  );

  const dots = useCallback(
    (p: Palette): ChartOption => ({
      textStyle: { color: p.soft, fontFamily: "inherit" },
      grid: GRID,
      tooltip: { trigger: "item", ...tooltip(p) },
      xAxis: { type: "time", min: windowOf(flow).start, max: windowOf(flow).end, axisLabel: { color: p.soft }, splitLine: { show: false } },
      yAxis: { type: "value", min: 0, name: "days", splitLine: { lineStyle: { color: p.line } }, axisLabel: { color: p.soft } },
      series: [
        {
          name: "Cycle time",
          type: "scatter",
          symbolSize: 10,
          color: p.accent,
          data: scatter.points.map((pt) => ({ value: [pt.done_at, pt.days], name: `${pt.key} ${pt.title}` })),
          markLine: {
            symbol: "none",
            label: { color: p.soft, formatter: "{b}" },
            lineStyle: { color: p.soft, type: "dashed" },
            data: [
              ...(scatter.median_days !== null ? [{ name: "median", yAxis: scatter.median_days }] : []),
              ...(scatter.p85_days !== null ? [{ name: "85%", yAxis: scatter.p85_days }] : []),
            ],
          },
        },
      ],
    }),
    [scatter, flow],
  );

  const ages = useCallback(
    (p: Palette): ChartOption => ({
      textStyle: { color: p.soft, fontFamily: "inherit" },
      grid: GRID,
      tooltip: { trigger: "axis", ...tooltip(p) },
      xAxis: { type: "category", data: flow.age.map((g) => g.label), axisLabel: { color: p.soft } },
      yAxis: { type: "value", minInterval: 1, splitLine: { lineStyle: { color: p.line } }, axisLabel: { color: p.soft } },
      series: [{ type: "bar", color: p.accent, data: flow.age.map((g) => g.count) }],
    }),
    [flow.age],
  );

  const openDot = useMemo(
    () => (index: number) => {
      const pt = scatter.points[index];
      if (pt) setDot({ task_id: pt.task_id, key: pt.key, title: pt.title, board_slug: pt.board_slug, board_name: "", column_name: "", at: pt.done_at, days: pt.days });
    },
    [scatter],
  );

  return (
    <div className="grid gap-4 lg:grid-cols-2">
      <Card title="Cumulative flow" hint="Tasks in each column at the end of each day (each week for 180 and 365 days); done columns at the bottom.">
        <Chart label="Cumulative flow" build={cumulative} height={260} />
      </Card>
      <Card title="Cycle time per task" hint="One dot per task finished in the period: days from leaving the first column to done. Click a dot for the task.">
        <Chart label="Cycle time per task" build={dots} height={260} onPoint={(pt) => openDot(pt.dataIndex)} />
      </Card>
      <Card title="Age of open work" hint="Open tasks by days since they were created. Click a bar for its tasks.">
        <Chart
          label="Age of open work"
          build={ages}
          height={220}
          onPoint={(pt) => {
            const g = flow.age[pt.dataIndex];
            if (g) onPick({ kpi: "age", bucket: g.key, label: `Open tasks, ${g.label} old` });
          }}
        />
      </Card>
      {dot && <RowDialog project={project} row={dot} onClose={() => setDot(null)} />}
    </div>
  );
}

const windowOf = (flow: Flow) => ({ start: flow.window_start, end: flow.window_end });
