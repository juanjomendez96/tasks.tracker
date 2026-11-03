import { useCallback, useMemo, useState, type ReactNode } from "react";
import type { DrillQuery, Kpis } from "@/lib/types";
import { cn } from "@/lib/utils";
import { Chart, type Palette } from "./Chart";
import type { ChartOption } from "./echarts";

export type Pick = DrillQuery & { label: string };

const weekLabel = (week: string) =>
  new Date(`${week}T00:00:00`).toLocaleDateString(undefined, { month: "short", day: "numeric" });

const base = (p: Palette) => ({
  textStyle: { color: p.soft, fontFamily: "inherit" },
  grid: { left: 40, right: 16, top: 28, bottom: 28 },
  tooltip: { trigger: "axis", backgroundColor: p.surface, borderColor: p.line, textStyle: { color: p.ink } },
  legend: { top: 0, right: 0, textStyle: { color: p.soft } },
});
const axes = (p: Palette, categories: string[]) => ({
  xAxis: { type: "category", data: categories, axisLine: { lineStyle: { color: p.line } }, axisLabel: { color: p.soft } },
  yAxis: { type: "value", minInterval: 1, splitLine: { lineStyle: { color: p.line } }, axisLabel: { color: p.soft } },
});

function Card({ title, hint, children, tools }: { title: string; hint: string; children: ReactNode; tools?: ReactNode }) {
  return (
    <section className="rounded-card border border-line bg-surface p-4">
      <div className="flex items-start gap-2">
        <h3 className="flex-1 text-base font-semibold">{title}</h3>
        {tools}
      </div>
      <p className="mb-2 text-xs text-ink-soft">{hint}</p>
      {children}
    </section>
  );
}

/** The charts of the page. Clicking a point asks for the tasks behind it. */
export default function Charts({ kpis, onPick }: { kpis: Kpis; onPick: (pick: Pick) => void }) {
  const weeks = useMemo(() => kpis.throughput.weeks.map((w) => w.week), [kpis]);
  const names = useMemo(() => weeks.map(weekLabel), [weeks]);

  const throughput = useCallback(
    (p: Palette): ChartOption => ({
      ...base(p),
      ...axes(p, names),
      legend: undefined,
      series: [{ name: "Done", type: "bar", data: kpis.throughput.weeks.map((w) => w.count), itemStyle: { color: p.accent, borderRadius: [4, 4, 0, 0] } }],
    }),
    [kpis, names],
  );
  const flow = useCallback(
    (p: Palette): ChartOption => ({
      ...base(p),
      ...axes(p, names),
      series: [
        { name: "Created", type: "line", data: kpis.created_vs_completed.weeks.map((w) => w.created), itemStyle: { color: p.soft }, lineStyle: { color: p.soft } },
        { name: "Completed", type: "line", data: kpis.created_vs_completed.weeks.map((w) => w.completed), itemStyle: { color: p.accent }, lineStyle: { color: p.accent } },
      ],
    }),
    [kpis, names],
  );
  const wip = useCallback(
    (p: Palette): ChartOption => {
      const cols = kpis.wip.columns;
      const several = new Set(cols.map((c) => c.board_id)).size > 1;
      return {
        ...base(p),
        ...axes(p, cols.map((c) => (several ? `${c.board_name}: ${c.name}` : c.name))),
        series: [
          { name: "Open tasks", type: "bar", data: cols.map((c) => ({ value: c.count, itemStyle: { color: c.over_limit ? p.danger : p.accent } })), itemStyle: { borderRadius: [4, 4, 0, 0] } },
          // the limit is drawn as a short bar-wide mark over the column (no line between columns)
          { name: "Limit", type: "line", data: cols.map((c) => c.wip_limit), symbol: "rect", symbolSize: [36, 3], lineStyle: { width: 0 }, itemStyle: { color: p.ink } },
        ],
      };
    },
    [kpis],
  );
  const share = useCallback(
    (p: Palette): ChartOption => ({
      textStyle: { color: p.soft, fontFamily: "inherit" },
      tooltip: { trigger: "item", backgroundColor: p.surface, borderColor: p.line, textStyle: { color: p.ink } },
      legend: { bottom: 0, textStyle: { color: p.soft } },
      series: [
        {
          type: "pie",
          radius: ["45%", "70%"],
          center: ["50%", "45%"],
          label: { color: p.ink, formatter: "{b}: {c}" },
          data: [
            { name: "Claude", value: kpis.claude_share.totals.activity_claude, itemStyle: { color: p.claude } },
            { name: "You and your team", value: kpis.claude_share.totals.activity_user, itemStyle: { color: p.line } },
          ],
        },
      ],
    }),
    [kpis],
  );
  const shareWeeks = useCallback(
    (p: Palette): ChartOption => ({
      ...base(p),
      ...axes(p, names),
      series: [
        { name: "Claude", type: "bar", stack: "activity", data: kpis.claude_share.weeks.map((w) => w.activity_claude), itemStyle: { color: p.claude } },
        { name: "You and your team", type: "bar", stack: "activity", data: kpis.claude_share.weeks.map((w) => w.activity_user), itemStyle: { color: p.line } },
      ],
    }),
    [kpis, names],
  );
  const funnelNames = ["New", "Exploring", "Promoted", "Discarded", "Tasks made"];
  const funnel = useCallback(
    (p: Palette): ChartOption => {
      const f = kpis.ideas_funnel;
      return {
        ...base(p),
        legend: undefined,
        grid: { left: 90, right: 24, top: 8, bottom: 8 },
        xAxis: { type: "value", minInterval: 1, splitLine: { lineStyle: { color: p.line } }, axisLabel: { color: p.soft } },
        yAxis: { type: "category", inverse: true, data: funnelNames, axisLine: { lineStyle: { color: p.line } }, axisLabel: { color: p.soft } },
        series: [{ name: "Ideas", type: "bar", data: [f.new, f.exploring, f.promoted, f.discarded, f.tasks_from_ideas], itemStyle: { color: p.accent, borderRadius: [0, 4, 4, 0] } }],
      };
    },
    [kpis],
  );

  const [groupBy, setGroupBy] = useState<"board" | "tag" | "priority">("board");
  const groups = kpis.done_by[groupBy];
  const doneBy = useCallback(
    (p: Palette): ChartOption => ({
      ...base(p),
      legend: undefined,
      tooltip: { ...base(p).tooltip, trigger: "item" },
      grid: { left: 110, right: 24, top: 8, bottom: 8 },
      xAxis: { type: "value", minInterval: 1, splitLine: { lineStyle: { color: p.line } }, axisLabel: { color: p.soft } },
      yAxis: { type: "category", inverse: true, data: groups.map((g) => g.label), axisLine: { lineStyle: { color: p.line } }, axisLabel: { color: p.soft, width: 96, overflow: "truncate" } },
      series: [
        {
          name: "Done",
          type: "bar",
          barMaxWidth: 28,
          data: groups.map((g) => (groupBy === "priority" ? { value: g.count, itemStyle: { color: p.prio[g.key.slice(9)] } } : g.count)),
          itemStyle: { color: p.accent, borderRadius: [0, 4, 4, 0] },
        },
      ],
    }),
    [groups, groupBy],
  );
  const leadTrend = useCallback(
    (p: Palette): ChartOption => ({
      ...base(p),
      ...axes(p, names),
      yAxis: { type: "value", splitLine: { lineStyle: { color: p.line } }, axisLabel: { color: p.soft, formatter: "{value} d" } },
      series: [
        { name: "Median", type: "line", connectNulls: true, data: kpis.lead_trend.map((w) => w.median_days), itemStyle: { color: p.accent }, lineStyle: { color: p.accent } },
        { name: "85th percentile", type: "line", connectNulls: true, data: kpis.lead_trend.map((w) => w.p85_days), itemStyle: { color: p.soft }, lineStyle: { color: p.soft, type: "dashed" } },
      ],
    }),
    [kpis, names],
  );

  const at = (index: number) => weeks[index];
  return (
    <div className="grid gap-4 lg:grid-cols-2">
      <Card title="Throughput" hint="Tasks that reached a done column, per week. Click a bar for its tasks.">
        <Chart label="Throughput per week" build={throughput} onPoint={(pt) => onPick({ kpi: "throughput", week: at(pt.dataIndex), label: `Done in the week of ${names[pt.dataIndex]}` })} />
      </Card>
      <Card title="Created and completed" hint="New tasks against finished ones, per week. Click a point for its tasks.">
        <Chart
          label="Created and completed per week"
          build={flow}
          onPoint={(pt) =>
            onPick(
              pt.seriesName === "Created"
                ? { kpi: "created", week: at(pt.dataIndex), label: `Created in the week of ${names[pt.dataIndex]}` }
                : { kpi: "throughput", week: at(pt.dataIndex), label: `Completed in the week of ${names[pt.dataIndex]}` },
            )
          }
        />
      </Card>
      <Card title="Work in progress" hint="Open tasks per column; red is over the column's limit, the dark mark is the limit.">
        <Chart
          label="Work in progress by column"
          build={wip}
          onPoint={(pt) => {
            const col = kpis.wip.columns[pt.dataIndex];
            onPick({ kpi: "wip", column: col.column_id, label: `Open in ${col.name}` });
          }}
        />
      </Card>
      <Card title="Ideas funnel" hint="Ideas by status now, and the tasks they produced. Click the last bar for those tasks.">
        <Chart label="Ideas funnel" build={funnel} height={220} onPoint={(pt) => pt.dataIndex === 4 && onPick({ kpi: "ideas", label: "Tasks that came from ideas" })} />
      </Card>
      <Card title="Claude's share" hint="Share of the activity done through Claude in the period. Click a slice for its entries.">
        <Chart
          label="Claude's share of the activity"
          build={share}
          onPoint={(pt) => onPick({ kpi: "activity", actor: pt.name === "Claude" ? "claude" : "user", label: `Activity by ${pt.name}` })}
        />
      </Card>
      <Card title="Claude's activity per week" hint="Activity entries per week, Claude against everyone else. Click a bar for its entries.">
        <Chart
          label="Claude's activity per week"
          build={shareWeeks}
          onPoint={(pt) => {
            const claude = pt.seriesName === "Claude";
            onPick({ kpi: "activity", week: at(pt.dataIndex), actor: claude ? "claude" : "user", label: `Activity by ${pt.seriesName} in the week of ${names[pt.dataIndex]}` });
          }}
        />
      </Card>
      <Card
        title="Done by"
        hint="The period's done tasks per board, tag or priority. Click a bar for its tasks."
        tools={
          <div role="group" aria-label="Group done tasks by" className="flex rounded-chip border border-line bg-surface p-0.5">
            {(["board", "tag", "priority"] as const).map((g) => (
              <button
                key={g}
                aria-pressed={g === groupBy}
                onClick={() => setGroupBy(g)}
                className={cn("rounded-chip px-2 py-0.5 text-xs capitalize", g === groupBy ? "bg-ink text-bg" : "text-ink-soft hover:bg-surface-2")}
              >
                {g}
              </button>
            ))}
          </div>
        }
      >
        <Chart
          label="Done by"
          build={doneBy}
          height={Math.max(160, groups.length * 34 + 16)}
          onPoint={(pt) => {
            const g = groups[pt.dataIndex];
            if (g) onPick({ kpi: "done_by", group: g.key, label: `Done: ${g.label}` });
          }}
        />
      </Card>
      <Card title="Lead time per week" hint="Median and 85th percentile days from created to first done, by the week it was done. Click a point for its tasks.">
        <Chart
          label="Lead time per week"
          build={leadTrend}
          onPoint={(pt) => onPick({ kpi: "lead_week", week: at(pt.dataIndex), label: `Lead time, week of ${names[pt.dataIndex]}` })}
        />
      </Card>
    </div>
  );
}
