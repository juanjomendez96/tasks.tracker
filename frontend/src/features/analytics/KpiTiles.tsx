import type { ReactNode } from "react";
import type { DrillQuery, Kpis } from "@/lib/types";
import { cn } from "@/lib/utils";

export const days = (value: number | null) => (value === null ? "–" : `${value} d`);
export const percent = (value: number | null) => (value === null ? "–" : `${value}%`);

/** One number; a click lists the tasks behind it. Shared by every Analytics tab. */
export function Tile({
  name,
  value,
  note,
  tone,
  onClick,
}: {
  name: string;
  value: ReactNode;
  note: string;
  tone?: "danger";
  onClick: () => void;
}) {
  return (
    <button
      onClick={onClick}
      className="flex animate-pop-in flex-col items-start gap-0.5 rounded-card border border-line bg-surface p-3 text-left hover:border-accent focus-visible:border-accent"
    >
      <span className="text-xs font-medium text-ink-soft">{name}</span>
      <strong className={cn("font-display text-3xl leading-tight", tone === "danger" && "text-prio-urgent")}>{value}</strong>
      <span className="text-xs text-ink-soft">{note}</span>
    </button>
  );
}

/** One tile per KPI. Every value is printed as the API sent it; clicking lists the tasks behind it. */
export function KpiTiles({ kpis, onPick }: { kpis: Kpis; onPick: (pick: DrillQuery & { label: string }) => void }) {
  const f = kpis.ideas_funnel;
  const last = `last ${kpis.period} days`;
  return (
    <div className="grid grid-cols-2 gap-3 md:grid-cols-4">
      <Tile name="Throughput" value={kpis.throughput.total} note={`tasks done, ${last}`} onClick={() => onPick({ kpi: "throughput", label: `Tasks done, ${last}` })} />
      <Tile
        name="Lead time"
        value={days(kpis.lead_time.median_days)}
        note={`median; 85% within ${days(kpis.lead_time.p85_days)}, ${kpis.lead_time.count} tasks`}
        onClick={() => onPick({ kpi: "lead_time", label: "Tasks behind the lead time" })}
      />
      <Tile
        name="Cycle time"
        value={days(kpis.cycle_time.median_days)}
        note={`median; 85% within ${days(kpis.cycle_time.p85_days)}, ${kpis.cycle_time.count} tasks`}
        onClick={() => onPick({ kpi: "cycle_time", label: "Tasks behind the cycle time" })}
      />
      <Tile
        name="Work in progress"
        value={kpis.wip.total}
        note={kpis.wip.over_limit_count ? `${kpis.wip.over_limit_count} column(s) over the limit` : "open tasks, none over a limit"}
        tone={kpis.wip.over_limit_count ? "danger" : undefined}
        onClick={() => onPick({ kpi: "wip", label: "Open tasks" })}
      />
      <Tile name="Blocked" value={kpis.blocked.count} note="open tasks waiting on another" tone={kpis.blocked.count ? "danger" : undefined} onClick={() => onPick({ kpi: "blocked", label: "Blocked tasks" })} />
      <Tile name="Overdue" value={kpis.overdue.count} note="open tasks past their due date" tone={kpis.overdue.count ? "danger" : undefined} onClick={() => onPick({ kpi: "overdue", label: "Overdue tasks" })} />
      <Tile
        name="Claude's share"
        value={percent(kpis.claude_share.totals.activity_share)}
        note={`of the activity; of the tasks created: ${percent(kpis.claude_share.totals.created_share)}`}
        onClick={() => onPick({ kpi: "activity", actor: "claude", label: "Activity by Claude" })}
      />
      <Tile
        name="Ideas"
        value={f.tasks_from_ideas}
        note={`tasks from ideas; ${f.new} new, ${f.exploring} exploring`}
        onClick={() => onPick({ kpi: "ideas", label: "Tasks that came from ideas" })}
      />
      <Tile
        name="Completion rate"
        value={percent(kpis.completion.rate)}
        note={`${kpis.completion.done} done for ${kpis.completion.created} created, ${last}`}
        onClick={() => onPick({ kpi: "throughput", label: `Tasks done, ${last} (created: ${kpis.completion.created})` })}
      />
    </div>
  );
}
