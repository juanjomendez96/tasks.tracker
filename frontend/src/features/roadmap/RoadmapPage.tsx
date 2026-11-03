import { useQueryClient } from "@tanstack/react-query";
import { useMemo, useState } from "react";
import { useNavigate, useParams, useSearchParams } from "react-router-dom";
import { BoardContext } from "@/features/board/context";
import { TaskDialog } from "@/features/board/TaskDialog";
import { api } from "@/lib/api";
import { useAllBoards, useBoardView, useProjects } from "@/lib/queries";
import type { RoadmapBar, RoadmapFilters, RoadmapUnscheduled, TaskRef, Zoom } from "@/lib/types";
import { cn } from "@/lib/utils";
import { Milestones } from "./Milestones";
import { Panels } from "./Panels";
import { Timeline, type Reschedule } from "./Timeline";
import { useRoadmap } from "./useRoadmap";

const ZOOMS: { value: Zoom; label: string }[] = [
  { value: "week", label: "Weeks" },
  { value: "month", label: "Months" },
  { value: "quarter", label: "Quarters" },
];
const MONTHS = [3, 6, 12, 24];
const DEFAULT_MONTHS = 6;
const field = "rounded-chip border border-line bg-surface px-2.5 py-1.5 outline-none focus:border-accent";

/** The task dialog of a bar, on the board the task lives on. */
function BarDialog({ project, bar, onClose }: { project: string; bar: RoadmapBar; onClose: () => void }) {
  const navigate = useNavigate();
  const { data: view } = useBoardView(project, bar.task.board_slug);
  const task = useMemo(() => view?.columns.flatMap((c) => c.tasks).find((t) => t.id === bar.task.id) ?? null, [view, bar.task.id]);
  const tagColors = useMemo(() => Object.fromEntries((view?.tags ?? []).map((t) => [t.name, t.color])), [view?.tags]);
  if (!view) return null;
  const openLinked = (other: TaskRef) => navigate(`/p/${project}/b/${other.board_slug}?task=${other.id}`);
  return (
    <BoardContext.Provider value={{ fields: view.fields, tagColors, projectSlug: project }}>
      <TaskDialog task={task} view={view} onClose={onClose} onOpenTask={openLinked} />
    </BoardContext.Provider>
  );
}

/** An unscheduled task opens the same dialog as a bar: only its board and id matter there. */
const asBar = (item: RoadmapUnscheduled): RoadmapBar => ({
  task: item.task,
  priority: item.priority,
  start: "",
  end: "",
  row: 0,
  done: false,
  overdue: false,
  conflict: false,
  parent_id: null,
  milestone_id: null,
});

/** /p/:slug/roadmap, for project admins. Zoom, board, tag and window live in the URL. */
export function RoadmapPage() {
  const { slug = "" } = useParams();
  const [params, setParams] = useSearchParams();
  const qc = useQueryClient();
  const { data: projects } = useProjects();
  const project = projects?.find((p) => p.slug === slug);
  const { data: allBoards = [] } = useAllBoards();
  const boards = allBoards.filter((b) => b.project_id === project?.id);
  const { data: view } = useBoardView(slug, boards[0]?.slug ?? "");
  const [highlight, setHighlight] = useState<number | null>(null);
  const [open, setOpen] = useState<RoadmapBar | null>(null);

  const zoom = ZOOMS.find((z) => z.value === params.get("zoom"))?.value ?? "month";
  const months = MONTHS.find((m) => String(m) === params.get("months")) ?? DEFAULT_MONTHS;
  const filters: RoadmapFilters = {
    board: params.get("board") ?? undefined,
    tag: params.get("tag") ?? undefined,
    months: months === DEFAULT_MONTHS ? undefined : months,
  };
  const allowed = project?.my_role === "admin";
  const { data: roadmap, error } = useRoadmap(slug, filters, allowed);

  if (!project) return null;
  if (!allowed) return <p className="p-8 text-ink-soft">The roadmap is for project admins.</p>;

  const set = (name: string, value: string) => {
    const next = new URLSearchParams(params);
    if (value) next.set(name, value);
    else next.delete(name);
    setParams(next, { replace: true });
  };
  const refresh = () => qc.invalidateQueries({ queryKey: ["roadmap"] });
  const reschedule = async ({ bar, start_date, due_date }: Reschedule) => {
    await api.updateTask(bar.task.id, { ...(start_date ? { start_date } : {}), ...(due_date ? { due_date } : {}) });
    await refresh();
  };

  return (
    <div className="relative h-full overflow-y-auto px-6 pb-10">
      <div className="mb-3 flex flex-wrap items-center gap-3">
        <h2 className="mr-auto text-xl font-bold">Roadmap</h2>
        <div role="group" aria-label="Zoom" className="flex rounded-chip border border-line bg-surface p-0.5">
          {ZOOMS.map((z) => (
            <button
              key={z.value}
              aria-pressed={z.value === zoom}
              onClick={() => set("zoom", z.value === "month" ? "" : z.value)}
              className={cn("rounded-chip px-2.5 py-1 text-xs", z.value === zoom ? "bg-ink text-bg" : "text-ink-soft hover:bg-surface-2")}
            >
              {z.label}
            </button>
          ))}
        </div>
        <label className="flex items-center gap-1.5 text-xs text-ink-soft">
          Board
          <select value={filters.board ?? ""} onChange={(e) => set("board", e.target.value)} className={field}>
            <option value="">All boards</option>
            {boards.map((b) => (
              <option key={b.id} value={b.slug}>
                {b.name}
              </option>
            ))}
          </select>
        </label>
        <label className="flex items-center gap-1.5 text-xs text-ink-soft">
          Tag
          <select value={filters.tag ?? ""} onChange={(e) => set("tag", e.target.value)} className={field}>
            <option value="">Any tag</option>
            {(view?.tags ?? []).map((t) => (
              <option key={t.name} value={t.name}>
                {t.name}
              </option>
            ))}
          </select>
        </label>
        <label className="flex items-center gap-1.5 text-xs text-ink-soft">
          Window
          <select value={months} onChange={(e) => set("months", e.target.value === String(DEFAULT_MONTHS) ? "" : e.target.value)} className={field}>
            {MONTHS.map((m) => (
              <option key={m} value={m}>
                {m} months
              </option>
            ))}
          </select>
        </label>
      </div>

      {error && <p className="text-prio-urgent">Couldn't load the roadmap: {String(error.message)}</p>}
      {!roadmap && !error && <p className="text-ink-soft">Loading…</p>}
      {roadmap && (
        <div className="flex flex-col gap-4">
          <div className="grid grid-cols-1 items-start gap-4 lg:grid-cols-[minmax(0,1fr)_19rem]">
            <Timeline
              roadmap={roadmap}
              zoom={zoom}
              highlight={highlight}
              onHighlight={setHighlight}
              onOpen={setOpen}
              onReschedule={reschedule}
              onDropTask={async (id, due_date) => {
                await api.updateTask(id, { due_date });
                await refresh();
              }}
            />
            <Panels roadmap={roadmap} onOpen={(item: RoadmapUnscheduled) => setOpen(asBar(item))} />
          </div>
          <Milestones projectId={project.id} />
        </div>
      )}
      {open && <BarDialog project={slug} bar={open} onClose={() => setOpen(null)} />}
    </div>
  );
}
