import { useParams } from "react-router-dom";
import { Badge } from "@/components/ui/badge";
import type { DrillQuery, Kpis } from "@/lib/types";
import { forecastDate } from "./Forecast";
import { Tile, days, percent } from "./KpiTiles";
import { useMilestoneForecasts } from "./useAnalytics";

type Pick = DrillQuery & { label: string };

const date = (iso: string) =>
  new Date(`${iso}T00:00:00`).toLocaleDateString(undefined, { year: "numeric", month: "short", day: "numeric" });
const bucketName = (key: string) => `Overdue ${key.replace("-", "–")} days`;

/** Due dates and milestones (TT-017): every number opens the tasks behind it. No charts, so it is quick. */
export function DatesTab({ kpis, onPick }: { kpis: Kpis; onPick: (pick: Pick) => void }) {
  const { slug = "" } = useParams();
  const { data: forecasts = [] } = useMilestoneForecasts(kpis.milestones.length ? slug : "");
  const d = kpis.dates;
  const t = kpis.on_time;
  const last = `last ${kpis.period} days`;
  return (
    <div className="flex flex-col gap-4">
      <div className="grid grid-cols-2 gap-3 md:grid-cols-4">
        <Tile
          name="On time"
          value={t.on_time}
          note={`of ${t.on_time + t.late} finished with a due date, ${last}`}
          onClick={() => onPick({ kpi: "on_time", label: `Finished on time, ${last}` })}
        />
        <Tile
          name="Late"
          value={t.late}
          note={t.no_due_date ? `${t.no_due_date} finished without a due date` : "finished after their due date"}
          tone={t.late ? "danger" : undefined}
          onClick={() => onPick({ kpi: "late", label: `Finished late, ${last}` })}
        />
        <Tile
          name="Due in 7 days"
          value={d.due_soon_7}
          note="open tasks due from today"
          onClick={() => onPick({ kpi: "due_soon", days: 7, label: "Due in the next 7 days" })}
        />
        <Tile
          name="Due in 14 days"
          value={d.due_soon_14}
          note="open tasks due from today"
          onClick={() => onPick({ kpi: "due_soon", days: 14, label: "Due in the next 14 days" })}
        />
        {d.overdue_age.map((g) => (
          <Tile
            key={g.key}
            name={bucketName(g.key)}
            value={g.count}
            note="open tasks, by days late"
            tone={g.count ? "danger" : undefined}
            onClick={() => onPick({ kpi: "overdue_age", bucket: g.key, label: `${bucketName(g.key)} late` })}
          />
        ))}
        <Tile
          name="No due date"
          value={d.no_due}
          note={`${percent(d.no_due_share)} of ${d.open_total} open tasks`}
          onClick={() => onPick({ kpi: "no_due", label: "Open tasks without a due date" })}
        />
        <Tile
          name="Planned vs actual"
          value={`${days(d.planned.median_actual_days)} / ${days(d.planned.median_planned_days)}`}
          note={`median actual / planned; ${d.planned.longer} of ${d.planned.count} took longer`}
          onClick={() => onPick({ kpi: "planned", label: `Planned against actual days, ${last}` })}
        />
      </div>

      <section className="rounded-card border border-line bg-surface p-4">
        <h3 className="text-base font-semibold">Milestones</h3>
        <p className="mb-2 text-xs text-ink-soft">
          Tasks done now against all of a milestone's tasks. At risk: tasks still open and the target date is within 7
          days or past.
        </p>
        {kpis.milestones.length === 0 ? (
          <p className="text-ink-soft">This project has no milestones.</p>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="text-xs text-ink-soft uppercase">
                <tr>
                  <th className="py-1.5 pr-3">Milestone</th>
                  <th className="py-1.5 pr-3">Target</th>
                  <th className="py-1.5 pr-3">Progress</th>
                  <th className="py-1.5 pr-3">Likely by (85 %)</th>
                  <th className="py-1.5">Status</th>
                </tr>
              </thead>
              <tbody>
                {kpis.milestones.map((m) => {
                  const share = m.total ? Math.round((100 * m.done) / m.total) : 0;
                  const f = forecasts.find((x) => x.milestone_id === m.milestone_id);
                  return (
                    <tr key={m.milestone_id} className="border-t border-line/60">
                      <td className="py-1.5 pr-3">
                        <button
                          aria-label={`Tasks of ${m.name}`}
                          onClick={() => onPick({ kpi: "milestone", milestone: m.milestone_id, label: `Tasks of ${m.name}` })}
                          className="font-medium hover:underline focus-visible:underline"
                        >
                          {m.name}
                        </button>
                      </td>
                      <td className="py-1.5 pr-3 text-ink-soft">{date(m.target_date)}</td>
                      <td className="py-1.5 pr-3">
                        <div className="flex items-center gap-2">
                          <div className="h-1.5 w-24 overflow-hidden rounded-full bg-surface-2">
                            <div className="h-full bg-ok" style={{ width: `${share}%` }} />
                          </div>
                          <span className="text-xs text-ink-soft">
                            {m.done} / {m.total}
                          </span>
                        </div>
                      </td>
                      <td className="py-1.5 pr-3">
                        {!f ? (
                          <span className="text-xs text-ink-soft">…</span>
                        ) : f.remaining === 0 ? (
                          <span className="text-xs text-ink-soft">Nothing left</span>
                        ) : !f.enough_history ? (
                          <span className="text-xs text-ink-soft">Too little history</span>
                        ) : (
                          <span className="flex items-center gap-2">
                            {f.p85 ? forecastDate(f.p85) : "not within two years"}
                            {f.late && <Badge tone="danger">Late</Badge>}
                          </span>
                        )}
                      </td>
                      <td className="py-1.5">{m.at_risk ? <Badge tone="danger">At risk</Badge> : <span className="text-xs text-ink-soft">On track</span>}</td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </div>
  );
}
