import { X } from "lucide-react";
import { useEffect, useMemo } from "react";
import { useNavigate, useSearchParams } from "react-router-dom";
import { Button } from "@/components/ui/button";
import { BoardContext } from "@/features/board/context";
import { TaskDialog } from "@/features/board/TaskDialog";
import { useBoardView } from "@/lib/queries";
import { useDialogParam } from "@/lib/searchParams";
import type { DrillQuery, DrillRow, KpiFilters, TaskRef } from "@/lib/types";
import { exportUrl } from "./ExportMenu";
import { useDrill } from "./useAnalytics";

// Lists whose days are a length of time, not a difference: no "+" sign.
const PLAIN_DAYS = new Set(["time_in_column", "waiting_now", "reviewed", "age"]);

const when = (iso: string) =>
  new Date(iso).toLocaleString(undefined, { year: "numeric", month: "short", day: "numeric", hour: "2-digit", minute: "2-digit" });

/** The task dialog of a row, on the board the task lives on. */
export function RowDialog({ project, row, onClose }: { project: string; row: DrillRow; onClose: () => void }) {
  const navigate = useNavigate();
  const { data: view } = useBoardView(project, row.board_slug);
  const task = useMemo(() => view?.columns.flatMap((c) => c.tasks).find((t) => t.id === row.task_id) ?? null, [view, row.task_id]);
  const tagColors = useMemo(() => Object.fromEntries((view?.tags ?? []).map((t) => [t.name, t.color])), [view?.tags]);
  if (!view) return null;
  /** A linked task opens where it lives, on its board. */
  const openLinked = (other: TaskRef) => navigate(`/p/${project}/b/${other.board_slug}?task=${other.id}`);
  return (
    <BoardContext.Provider value={{ fields: view.fields, tagColors, projectSlug: project }}>
      <TaskDialog task={task} view={view} onClose={onClose} onOpenTask={openLinked} />
    </BoardContext.Provider>
  );
}

/** The tasks behind the number or chart point that was clicked; a row opens the usual task dialog. */
export function DrillDown({
  project,
  filters,
  pick,
  onClose,
}: {
  project: string;
  filters: KpiFilters;
  pick: (DrillQuery & { label: string }) | null;
  onClose: () => void;
}) {
  const query = pick && (({ label: _, ...q }) => q)(pick);
  const { data: rows, isLoading, error } = useDrill(project, filters, query);
  // ?task=ID is a row's open dialog (TT-057); a task that is not in the list opens nothing.
  const [params] = useSearchParams();
  const dialog = useDialogParam("task");
  const wanted = pick ? Number(params.get("task")) || null : null;
  const open = (wanted && rows?.find((r) => r.task_id === wanted)) || null;
  useEffect(() => {
    if (wanted && rows && !open) dialog.drop();
  }, [wanted, rows, open, dialog]);
  if (!pick) return null;
  return (
    <section aria-label="Tasks behind this number" className="animate-fade-in rounded-card border border-line bg-surface p-4">
      <div className="mb-2 flex items-center gap-2">
        <h3 className="flex-1 text-base font-semibold">{pick.label}</h3>
        {query && (
          <a href={exportUrl(project, filters, query)} download className="text-xs text-ink-soft underline-offset-2 hover:text-ink hover:underline print:hidden">
            Download CSV
          </a>
        )}
        <Button variant="ghost" size="icon" aria-label="Close the list" onClick={onClose} className="print:hidden">
          <X size={15} />
        </Button>
      </div>
      {isLoading && <p className="text-ink-soft">Loading…</p>}
      {error && <p className="text-prio-urgent">{String(error)}</p>}
      {rows && rows.length === 0 && <p className="text-ink-soft">No tasks behind this number.</p>}
      {rows && rows.length > 0 && (
        <ul className="divide-y divide-line">
          {rows.map((row, i) => (
            <li key={`${row.task_id}-${row.at}-${i}`}>
              <button onClick={() => dialog.open(String(row.task_id))} className="flex w-full items-baseline gap-3 rounded-chip px-2 py-1.5 text-left hover:bg-surface-2">
                <span className="w-20 shrink-0 font-mono text-xs text-ink-soft">{row.key}</span>
                <span className="min-w-0 flex-1 truncate">{row.title}</span>
                <span className="hidden shrink-0 text-xs text-ink-soft sm:inline">{row.board_name}</span>
                {row.days !== null && (
                  <span className="shrink-0 text-xs font-medium text-ink-soft">
                    {row.days > 0 && !PLAIN_DAYS.has(pick.kpi) ? `+${row.days}` : row.days} d
                  </span>
                )}
                {row.blocked_days != null && <span className="shrink-0 text-xs font-medium text-ink-soft">{row.blocked_days} d blocked</span>}
                <span className="shrink-0 text-xs text-ink-soft">
                  {row.from_column ? `${row.from_column} → ${row.to_column}` : row.column_name}
                </span>
                <span className="hidden shrink-0 text-xs text-ink-soft md:inline">{when(row.at)}</span>
              </button>
            </li>
          ))}
        </ul>
      )}
      {open && <RowDialog project={project} row={open} onClose={dialog.close} />}
    </section>
  );
}
