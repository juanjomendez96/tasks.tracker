import { useQueryClient } from "@tanstack/react-query";
import { useEffect, useMemo, useState } from "react";
import { useNavigate, useParams, useSearchParams } from "react-router-dom";
import { BoardContext } from "@/features/board/context";
import { TaskDialog } from "@/features/board/TaskDialog";
import { api } from "@/lib/api";
import { useAllBoards, useBoardView, useProjects, useTags } from "@/lib/queries";
import type { RoadmapBar, RoadmapUnscheduled, TaskRef } from "@/lib/types";
import { cn } from "@/lib/utils";
import { Milestones } from "./Milestones";
import { Panels } from "./Panels";
import { Timeline, type Reschedule } from "./Timeline";
import { DEFAULT_MONTHS, MONTHS, readParams, useRoadmap, ZOOMS } from "./useRoadmap";
import { useDialogParam, useSetSearchParam } from "@/lib/searchParams";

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
  status_color: null,
  status_rank: 0,
});

/** /p/:slug/roadmap, for project admins. Zoom, board, tag, milestone and window live in the URL. */
export function RoadmapPage() {
  const { slug = "" } = useParams();
  const [params] = useSearchParams();
  const set = useSetSearchParam();
  const qc = useQueryClient();
  const { data: projects } = useProjects();
  const project = projects?.find((p) => p.slug === slug);
  const { data: allBoards = [] } = useAllBoards();
  const boards = allBoards.filter((b) => b.project_id === project?.id);
  // Only the tag names: loading a board here would fetch every task of it.
  const { data: tags = [] } = useTags(project?.id);
  const [highlight, setHighlight] = useState<number | null>(null);
  const dialog = useDialogParam("task");

  const { zoom, months, filters } = readParams(params);
  const allowed = project?.my_role === "admin";
  const { data: roadmap, error, isPlaceholderData } = useRoadmap(slug, filters, allowed);
  // ?task=ID is the open dialog (TT-057): a bar, else an unscheduled task; anything else opens nothing.
  const wanted = Number(params.get("task")) || null;
  const open = useMemo(() => {
    if (!wanted || !roadmap) return null;
    const bar = roadmap.lanes.flatMap((l) => l.rows).find((b) => b.task.id === wanted);
    const item = roadmap.unscheduled.find((u) => u.task.id === wanted);
    return bar ?? (item ? asBar(item) : null);
  }, [wanted, roadmap]);
  useEffect(() => {
    if (wanted && roadmap && !isPlaceholderData && !open) dialog.drop();
  }, [wanted, roadmap, isPlaceholderData, open, dialog]);
  const setOpen = (bar: RoadmapBar) => dialog.open(String(bar.task.id));

  if (!project) return null;
  if (!allowed) return <p className="p-8 text-ink-soft">The roadmap is for project admins.</p>;

  const refresh = () => qc.invalidateQueries({ queryKey: ["roadmap"] });
  const reschedule = async ({ bar, start_date, due_date }: Reschedule) => {
    await api.updateTask(bar.task.id, { ...(start_date ? { start_date } : {}), ...(due_date ? { due_date } : {}) });
    await refresh();
  };

  return (
    <div className="relative h-full overflow-y-auto px-6 pb-10 max-md:px-3">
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
            {tags.map((t) => (
              <option key={t.name} value={t.name}>
                {t.name}
              </option>
            ))}
          </select>
        </label>
        <label className="flex items-center gap-1.5 text-xs text-ink-soft">
          Milestone
          <select value={filters.milestone ?? ""} onChange={(e) => set("milestone", e.target.value)} className={field}>
            <option value="">Any milestone</option>
            <option value="none">No milestone</option>
            {roadmap?.milestones.map((m) => (
              <option key={m.id} value={String(m.id)}>
                {m.name}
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
      {open && <BarDialog project={slug} bar={open} onClose={dialog.close} />}
    </div>
  );
}
