import { Filter } from "lucide-react";
import type { BoardRow, DrillQuery, Kpis } from "@/lib/types";
import { cn } from "@/lib/utils";
import { days, percent } from "./KpiTiles";

type Pick = DrillQuery & { label: string };

/** A number in the table: it opens the tasks behind it, on that board (TT-020 REQ-03). */
function Num({ label, children, onClick, tone }: { label: string; children: React.ReactNode; onClick: () => void; tone?: boolean }) {
  return (
    <button
      type="button"
      aria-label={label}
      onClick={(e) => {
        e.stopPropagation();
        onClick();
      }}
      className={cn("rounded-chip px-1.5 py-0.5 tabular-nums hover:bg-surface-2 focus-visible:bg-surface-2", tone && "font-semibold text-prio-urgent")}
    >
      {children}
    </button>
  );
}

/**
 * Board comparison on Overview when no board filter is set (TT-020): one row per board, each number opens
 * its tasks, and the row (or its filter button) narrows the page to that board.
 */
export function BoardTable({ kpis, onPick, onBoard }: { kpis: Kpis; onPick: (p: Pick) => void; onBoard: (slug: string) => void }) {
  if (kpis.boards.length === 0) return null; // the API sends none when a board filter is set
  const last = `last ${kpis.period} days`;
  const pick = (b: BoardRow, kpi: string, label: string) => onPick({ kpi, board: b.slug, label: `${label} on ${b.name}` });
  return (
    <section aria-labelledby="board-table-title" className="rounded-card border border-line bg-surface p-4">
      <h3 id="board-table-title" className="mb-2 font-semibold">Boards</h3>
      <div className="overflow-x-auto">
        <table aria-label="Boards" className="w-full text-left text-sm">
          <thead className="text-xs text-ink-soft">
            <tr>
              <th className="py-1.5 pr-2 font-medium">Board</th>
              <th className="px-2 font-medium">Open</th>
              <th className="px-2 font-medium">Done, {last}</th>
              <th className="px-2 font-medium">In progress / limit</th>
              <th className="px-2 font-medium">Blocked</th>
              <th className="px-2 font-medium">Overdue</th>
              <th className="px-2 font-medium">Lead time (median)</th>
              <th className="px-2 font-medium">Rework</th>
            </tr>
          </thead>
          <tbody>
            {kpis.boards.map((b) => (
              <tr key={b.board_id} onClick={() => onBoard(b.slug)} className="cursor-pointer border-t border-line/60 hover:bg-surface-2/60">
                <th scope="row" className="py-1.5 pr-2 font-medium">
                  <span className="flex items-center gap-1.5">
                    {b.name}
                    <button
                      type="button"
                      aria-label={`Show only ${b.name}`}
                      onClick={(e) => {
                        e.stopPropagation();
                        onBoard(b.slug);
                      }}
                      className="rounded-chip p-1 text-ink-soft hover:bg-surface hover:text-ink"
                    >
                      <Filter size={12} />
                    </button>
                  </span>
                </th>
                <td className="px-1">
                  <Num label={`${b.name}: open tasks, ${b.open}`} onClick={() => pick(b, "wip", "Open tasks")}>{b.open}</Num>
                </td>
                <td className="px-1">
                  <Num label={`${b.name}: done, ${b.done}`} onClick={() => pick(b, "throughput", `Done, ${last},`)}>{b.done}</Num>
                </td>
                <td className="px-1">
                  <Num
                    label={`${b.name}: in progress, ${b.in_progress}${b.wip_limit !== null ? ` of ${b.wip_limit}` : ""}`}
                    tone={b.columns_over_limit > 0}
                    onClick={() => pick(b, "in_progress", "In progress")}
                  >
                    {b.in_progress}
                    {b.wip_limit !== null && <span className="text-ink-soft"> / {b.wip_limit}</span>}
                  </Num>
                </td>
                <td className="px-1">
                  <Num label={`${b.name}: blocked, ${b.blocked}`} tone={b.blocked > 0} onClick={() => pick(b, "blocked", "Blocked tasks")}>{b.blocked}</Num>
                </td>
                <td className="px-1">
                  <Num label={`${b.name}: overdue, ${b.overdue}`} tone={b.overdue > 0} onClick={() => pick(b, "overdue", "Overdue tasks")}>{b.overdue}</Num>
                </td>
                <td className="px-1">
                  <Num label={`${b.name}: lead time, ${days(b.lead_median_days)}`} onClick={() => pick(b, "lead_time", "Tasks behind the lead time")}>
                    {days(b.lead_median_days)}
                  </Num>
                </td>
                <td className="px-1">
                  <Num label={`${b.name}: rework, ${percent(b.rework_rate)}`} onClick={() => pick(b, "sent_back", "Sent back")}>
                    {percent(b.rework_rate)}
                  </Num>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </section>
  );
}

/** Parents and their subtasks now (TT-020): shown when the filters leave any parent. */
export function SubtaskCard({ kpis, onPick }: { kpis: Kpis; onPick: (p: Pick) => void }) {
  const s = kpis.subtasks;
  if (!s || s.parents === 0) return null;
  return (
    <section aria-label="Subtask progress" className="flex flex-wrap items-center gap-x-6 gap-y-2 rounded-card border border-line bg-surface p-4 text-sm">
      <h3 className="font-semibold">Subtask progress</h3>
      <button type="button" onClick={() => onPick({ kpi: "subtasks_done", label: "Parents with every subtask done" })} className="hover:underline">
        <strong className="tabular-nums">
          {s.fully_done} of {s.parents}
        </strong>{" "}
        parents have every subtask done ({percent(s.share)})
      </button>
      <button type="button" onClick={() => onPick({ kpi: "parents", label: "Tasks with subtasks" })} className="text-ink-soft hover:underline">
        All parents: {s.parents}
      </button>
      <button
        type="button"
        onClick={() => onPick({ kpi: "ready_to_close", label: "Ready to close: subtasks done, parent still open" })}
        className={cn("hover:underline", s.ready_to_close > 0 && "font-semibold text-prio-urgent")}
      >
        Ready to close: {s.ready_to_close}
      </button>
    </section>
  );
}
