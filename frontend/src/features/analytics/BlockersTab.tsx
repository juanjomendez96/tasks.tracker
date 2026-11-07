import { useCallback, useMemo, useState } from "react";
import { useParams, useSearchParams } from "react-router-dom";
import type { DrillRow, KpiFilters, TopBlocker } from "@/lib/types";
import { Chart, type Palette } from "./Chart";
import type { ChartOption } from "./echarts";
import { Tile, days, percent } from "./KpiTiles";
import type { TabProps } from "./AnalyticsPage";
import { RowDialog } from "./DrillDown";
import { useBlockers } from "./useAnalytics";


const weekLabel = (week: string) => new Date(`${week}T00:00:00`).toLocaleDateString(undefined, { month: "short", day: "numeric" });

/**
 * How long work waits on other tasks (TT-019): time blocked of the tasks finished in the period,
 * open tasks blocked at the end of each week, and the open tasks that block the most now.
 * Its numbers come from their own request, so the Overview does not pay for the link replay.
 */
export default function BlockersTab({ kpis, onPick, drill }: TabProps) {
  const { slug = "" } = useParams();
  const [params] = useSearchParams(); // the same filters as the page, which keeps them in the URL
  const filters: KpiFilters = { period: kpis.period, board: params.get("board") ?? undefined, tag: params.get("tag") ?? undefined };
  const { data: b, error } = useBlockers(slug, filters);
  const last = `last ${kpis.period} days`;
  const names = useMemo(() => (b?.weeks ?? []).map((w) => weekLabel(w.week)), [b]);
  const [open, setOpen] = useState<TopBlocker | null>(null);
  // RowDialog needs a drill row; a top blocker carries the same task facts.
  const asRow = (t: TopBlocker): DrillRow => ({ ...t, column_name: "", at: "", days: null, blocked_days: t.longest_days });

  const perWeek = useCallback(
    (p: Palette): ChartOption => ({
      textStyle: { color: p.soft, fontFamily: "inherit" },
      grid: { left: 40, right: 16, top: 16, bottom: 28 },
      tooltip: { trigger: "axis", backgroundColor: p.surface, borderColor: p.line, textStyle: { color: p.ink } },
      xAxis: { type: "category", data: names, axisLine: { lineStyle: { color: p.line } }, axisLabel: { color: p.soft } },
      yAxis: { type: "value", minInterval: 1, splitLine: { lineStyle: { color: p.line } }, axisLabel: { color: p.soft } },
      series: [
        {
          name: "Blocked",
          type: "line",
          data: (b?.weeks ?? []).map((w) => w.count),
          itemStyle: { color: p.danger },
          lineStyle: { color: p.danger },
          symbolSize: 8,
        },
      ],
    }),
    [b, names],
  );

  if (error) return <p className="text-prio-urgent">Couldn't load the blockers: {String(error.message)}</p>;
  if (!b) return <p className="text-ink-soft">Loading…</p>;
  return (
    <div className="flex flex-col gap-4">
      <div className="grid grid-cols-2 gap-3 md:grid-cols-4">
        <Tile
          name="Time blocked"
          value={days(b.median_blocked_days)}
          note={`median of the ${b.sample} ${b.sample === 1 ? "task" : "tasks"} finished, ${last}`}
          onClick={() => onPick({ kpi: "blocked_time", label: `Finished tasks that were blocked, ${last}` })}
        />
        <Tile
          name="Ever blocked"
          value={b.blocked_count}
          note={`${percent(b.share_blocked)} of the tasks finished, ${last}`}
          tone={b.blocked_count ? "danger" : undefined}
          onClick={() => onPick({ kpi: "blocked_time", label: `Finished tasks that were blocked, ${last}` })}
        />
        <Tile
          name="Blocking now"
          value={b.top_total}
          note="open tasks that block open work"
          tone={b.top_total ? "danger" : undefined}
          onClick={() => onPick({ kpi: "top_blockers", label: "Open tasks that block others" })}
        />
      </div>
      {drill}

      <section className="rounded-card border border-line bg-surface p-4">
        <h3 className="text-base font-semibold">Blocked per week</h3>
        <p className="mb-2 text-xs text-ink-soft">Open tasks blocked at the end of each week. Click a point for its tasks.</p>
        <Chart
          label="Blocked tasks per week"
          build={perWeek}
          onPoint={(pt) => {
            const week = b.weeks[pt.dataIndex]?.week;
            if (week) onPick({ kpi: "blocked_week", week, label: `Blocked at the end of the week of ${names[pt.dataIndex]}` });
          }}
        />
      </section>

      <section className="rounded-card border border-line bg-surface p-4">
        <h3 className="text-base font-semibold">Top blockers</h3>
        <p className="mb-2 text-xs text-ink-soft">
          Open tasks that block the most open tasks now, then the longest block they cause. A row opens the blocker.
        </p>
        {b.top.length === 0 ? (
          <p className="text-ink-soft">Nothing is blocked right now.</p>
        ) : (
          <div className="overflow-x-auto">
            <table aria-label="Top blockers" className="w-full text-left text-sm">
              <thead className="text-xs text-ink-soft uppercase">
                <tr>
                  <th className="py-1.5 pr-3">Task</th>
                  <th className="py-1.5 pr-3">Board</th>
                  <th className="py-1.5 pr-3">Blocks</th>
                  <th className="py-1.5">Longest block</th>
                </tr>
              </thead>
              <tbody>
                {b.top.map((t) => (
                  <tr key={t.task_id} className="border-t border-line/60">
                    <td className="py-1.5 pr-3">
                      <span className="mr-2 font-mono text-xs text-ink-soft">{t.key}</span>
                      <button
                        onClick={() => setOpen(t)}
                        className="font-medium hover:underline focus-visible:underline"
                      >
                        {t.title}
                      </button>
                    </td>
                    <td className="py-1.5 pr-3 text-ink-soft">{t.board_name}</td>
                    <td className="py-1.5 pr-3">{t.blocks}</td>
                    <td className="py-1.5 text-ink-soft">{days(t.longest_days)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
        {b.top_total > b.top.length && (
          <p className="mt-2 text-xs text-ink-soft">
            Showing {b.top.length} of {b.top_total}; "Blocking now" lists them all.
          </p>
        )}
      </section>
      {open && <RowDialog project={slug} row={asRow(open)} onClose={() => setOpen(null)} />}
    </div>
  );
}
