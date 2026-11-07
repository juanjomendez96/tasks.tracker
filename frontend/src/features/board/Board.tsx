import {
  DndContext,
  DragOverlay,
  MouseSensor,
  TouchSensor,
  closestCorners,
  pointerWithin,
  useSensor,
  useSensors,
  type CollisionDetection,
  type DragEndEvent,
  type DragStartEvent,
} from "@dnd-kit/core";
import { Bookmark, Pencil, Plus, Trash2, X } from "lucide-react";
import { useEffect, useMemo, useRef, useState } from "react";
import { useNavigate, useParams, useSearchParams } from "react-router-dom";
import { Button } from "@/components/ui/button";
import { api } from "@/lib/api";
import { useMe } from "@/lib/auth";
import { usePhone } from "@/lib/hooks";
import { filterKey, filtersToParams, isEmpty, matches, paramsToFilters } from "@/lib/filters";
import { useDialogParam } from "@/lib/searchParams";
import { useBoardView, useInvalidating, useMilestones, useMoveTask, useProjects } from "@/lib/queries";
import type { Filters, MilestoneRef, Task, TaskRef } from "@/lib/types";
import { cn } from "@/lib/utils";
import { ColumnSwitcher } from "./ColumnSwitcher";
import { BoardContext } from "./context";
import { FilterBar } from "./FilterBar";
import { Lane } from "./Lane";
import { useCollapsedColumns } from "./collapsed";
import { CardBody } from "./TaskCard";
import { TaskDialog } from "./TaskDialog";

/** A collapsed column is a narrow strip: a drop counts for it whenever the pointer is inside it. */
const collision: CollisionDetection = (args) => {
  const strip = pointerWithin(args).filter((hit) => hit.data?.droppableContainer.data.current?.collapsed);
  return strip.length ? strip : closestCorners(args);
};

const viewTab = (on: boolean) =>
  cn(
    "rounded-chip px-2.5 py-1 text-xs",
    on ? "bg-ink text-bg" : "text-ink-soft hover:bg-surface-2 hover:text-ink",
  );

export function Board() {
  const { slug = "", board: boardSlug = "" } = useParams();
  const [params, setParams] = useSearchParams();
  const filters = useMemo(() => paramsToFilters(params), [params]);
  const { data: view, isLoading, error } = useBoardView(slug, boardSlug);
  const move = useMoveTask(slug, boardSlug);
  const create = useInvalidating(api.createTask, ["board"]);
  const saveView = useInvalidating((d: { boardId: number; name: string; filters: Filters }) => api.createView(d.boardId, { name: d.name, filters: d.filters }), ["board"]);
  const renameView = useInvalidating((d: { id: number; name: string }) => api.updateView(d.id, { name: d.name }), ["board"]);
  const deleteView = useInvalidating((id: number) => api.deleteView(id), ["board"]);
  const [active, setActive] = useState<Task | null>(null);
  const dialog = useDialogParam("task");
  // Why the last move did not happen: a column rule (TT-056), from the board's answer or the server's.
  const [notice, setNotice] = useState<string | null>(null);
  const navigate = useNavigate();
  const wantedTask = Number(params.get("task")) || null;
  // A small drag distance keeps clicks (open dialog) distinct from drags. On a touch screen a card
  // must be held first, so a swipe that starts on a card scrolls instead of dragging it (TT-052).
  const sensors = useSensors(
    useSensor(MouseSensor, { activationConstraint: { distance: 6 } }),
    useSensor(TouchSensor, { activationConstraint: { delay: 250, tolerance: 5 } }),
  );
  const phone = usePhone();
  const lanes = useRef<HTMLDivElement>(null);
  const collapsed = useCollapsedColumns(view?.board.id ?? 0);
  const { data: projects } = useProjects();
  const canEdit = projects?.find((p) => p.slug === slug)?.my_role === "admin";
  const me = useMe()?.username;
  // The milestones the board's tasks carry, plus the project's own for its admins (TT-055).
  const { data: projectMilestones } = useMilestones(view?.project.id ?? 0, canEdit && !!view);
  const milestones = useMemo(() => {
    const byId = new Map<number, MilestoneRef>();
    for (const m of projectMilestones ?? []) byId.set(m.id, m);
    for (const t of view?.columns.flatMap((c) => c.tasks) ?? []) if (t.milestone) byId.set(t.milestone.id, t.milestone);
    return [...byId.values()].sort((a, b) => a.target_date.localeCompare(b.target_date) || a.id - b.id);
  }, [projectMilestones, view]);

  const visible = useMemo(
    () =>
      view?.columns.map((c) => ({
        ...c,
        tasks: c.tasks.filter((t) => matches(t, filters, view.fields, me)),
      })) ?? [],
    [view, filters, me],
  );
  const tagColors = useMemo(() => Object.fromEntries((view?.tags ?? []).map((t) => [t.name, t.color])), [view?.tags]);

  // ?task=ID is the open dialog (TT-057). A task that is not on this board, or that this person cannot
  // see, opens nothing and the parameter goes.
  const allTasks = useMemo(() => view?.columns.flatMap((c) => c.tasks) ?? [], [view]);
  const dialogTask = (wantedTask && allTasks.find((t) => t.id === wantedTask)) || null;
  useEffect(() => {
    if (wantedTask && view && !dialogTask) dialog.drop();
  }, [wantedTask, view, dialogTask, dialog]);

  if (isLoading) return <p className="p-8 text-ink-soft">Loading board…</p>;
  if (error || !view) return <p className="p-8 text-prio-urgent">Couldn't load this board: {String(error)}</p>;

  const setFilters = (next: Filters) => {
    const p = filtersToParams(next);
    const task = new URLSearchParams(window.location.search).get("task");
    if (task) p.set("task", task); // a filter change never closes the open task
    setParams(p, { replace: true });
  };
  const activeView = view.views.find((v) => filterKey(v.filters) === filterKey(filters));

  /** Follow a link: stay on this board when the task is here, otherwise go to its board. */
  const openLinked = (other: TaskRef) => {
    const local = allTasks.find((t) => t.id === other.id);
    if (local) dialog.open(String(local.id));
    else navigate(`/p/${view.project.slug}/b/${other.board_slug}?task=${other.id}`);
  };

  const onDragStart = (e: DragStartEvent) => setActive(e.active.data.current?.task ?? null);

  /** Move unless the server said this task may not enter the column (TT-056, D5): it decides, we only read. */
  const tryMove = (task: Task, column: { id: number; name: string }, place: { after_id?: number; before_id?: number } = {}) => {
    const reasons = task.refused?.[column.id];
    if (reasons?.length) return setNotice(`Can't move ${task.key} to ${column.name}: ${reasons.join("; ")}`);
    setNotice(null);
    move.mutate({ id: task.id, column_id: column.id, ...place }, { onError: (e) => setNotice(e.message) });
  };

  const onDragEnd = ({ active: a, over }: DragEndEvent) => {
    setActive(null);
    if (!over) return;
    const task: Task = a.data.current?.task;
    const overData = over.data.current;
    const column = visible.find((c) =>
      overData?.type === "column" ? c.id === overData.column.id : c.id === overData?.task.column_id,
    );
    if (!task || !column) return;

    // Neighbours come from the *visible* list; fractional positions make that safe while filtered.
    const others = column.tasks.filter((t) => t.id !== task.id);
    let index = others.length; // dropped on the lane itself → bottom
    if (overData?.type === "task") {
      const overIndex = others.findIndex((t) => t.id === overData.task.id);
      const from = column.tasks.findIndex((t) => t.id === task.id);
      const movingDown = column.id === task.column_id && from >= 0 && from < column.tasks.findIndex((t) => t.id === overData.task.id);
      index = overIndex + (movingDown ? 1 : 0);
    }
    if (column.id === task.column_id && column.tasks.findIndex((t) => t.id === task.id) === index) return;
    tryMove(task, column, { after_id: others[index - 1]?.id, before_id: others[index]?.id });
  };

  return (
    <BoardContext.Provider value={{ fields: view.fields, tagColors, projectSlug: view.project.slug, board: view.board }}>
      <div className="flex h-full flex-col">
        <div className="flex flex-wrap items-center gap-1 px-6 pb-2 max-md:px-3">
          <button className={viewTab(isEmpty(filters))} onClick={() => setFilters({})}>
            All tasks
          </button>
          {view.views.map((v) => (
            <button key={v.id} className={viewTab(activeView?.id === v.id)} onClick={() => setFilters(v.filters)}>
              {v.name}
            </button>
          ))}
          {!isEmpty(filters) && !activeView && (
            <Button
              variant="outline"
              size="sm"
              onClick={() => {
                const name = window.prompt("Name this view")?.trim();
                if (name) saveView.mutate({ boardId: view.board.id, name, filters });
              }}
            >
              <Bookmark size={13} /> Save as view
            </Button>
          )}
          {activeView && (
            <>
              <Button
                variant="ghost"
                size="sm"
                onClick={() => {
                  const name = window.prompt("Rename view", activeView.name)?.trim();
                  if (name) renameView.mutate({ id: activeView.id, name });
                }}
              >
                <Pencil size={12} /> Rename
              </Button>
              <Button
                variant="danger"
                size="sm"
                onClick={() => window.confirm(`Delete the view “${activeView.name}”?`) && deleteView.mutate(activeView.id)}
              >
                <Trash2 size={12} /> Delete view
              </Button>
            </>
          )}
        </div>
        <FilterBar filters={filters} onChange={setFilters} tags={view.tags} fields={view.fields} milestones={milestones} />
        {notice && (
          <p
            role="alert"
            className="mx-6 mb-2 flex items-start gap-2 rounded-chip border border-prio-urgent/40 bg-prio-urgent/10 px-3 py-2 text-sm text-prio-urgent max-md:mx-3"
          >
            <span className="min-w-0 flex-1">{notice}</span>
            <button type="button" aria-label="Dismiss" onClick={() => setNotice(null)} className="shrink-0 rounded-chip p-0.5 hover:bg-prio-urgent/15">
              <X size={14} />
            </button>
          </p>
        )}
        {phone && <ColumnSwitcher columns={visible} lanes={lanes} />}

        <DndContext sensors={sensors} collisionDetection={collision} onDragStart={onDragStart} onDragEnd={onDragEnd}>
          {/* On a phone: one lane across the width, snapping (TT-052). */}
          <div
            ref={lanes}
            className="flex min-h-0 flex-1 items-start gap-3 overflow-x-auto px-6 pb-6 max-md:snap-x max-md:snap-mandatory max-md:scroll-px-3 max-md:px-3"
          >
            {visible.map((column, i) => (
              <Lane
                key={column.id}
                column={column}
                total={view.columns[i].tasks.length}
                siblings={view.columns}
                canEdit={canEdit}
                refused={active?.refused?.[column.id]}
                collapsed={collapsed.isCollapsed(column.id)}
                onToggle={() => collapsed.toggle(column.id)}
                onOpen={(task) => dialog.open(String(task.id))}
                onMove={phone ? (task, column_id) => tryMove(task, view.columns.find((c) => c.id === column_id) ?? column) : undefined}
                onAdd={(column_id, title) =>
                  create.mutate({ project_id: view.project.id, board_id: view.board.id, column_id, title })
                }
              />
            ))}
            {canEdit && <AddColumn boardId={view.board.id} />}
          </div>
          <DragOverlay>{active && <CardBody task={active} dragging />}</DragOverlay>
        </DndContext>
        <TaskDialog task={dialogTask} view={view} onClose={dialog.close} onOpenTask={openLinked} />
      </div>
    </BoardContext.Provider>
  );
}

/** After the last column, for project admins: name a new column and press Enter (TT-014). */
function AddColumn({ boardId }: { boardId: number }) {
  const [adding, setAdding] = useState(false);
  const [name, setName] = useState("");
  const add = useInvalidating((n: string) => api.addColumn(boardId, { name: n }), ["board", "roadmap"]);
  const finish = (save: boolean) => {
    const value = name.trim();
    if (save && value) add.mutate(value);
    setName("");
    setAdding(false);
  };
  if (!adding)
    return (
      <button
        type="button"
        onClick={() => setAdding(true)}
        className="flex w-[var(--lane-width)] shrink-0 items-center gap-2 rounded-card border border-dashed max-md:snap-start border-line px-3 py-2.5 text-sm text-ink-soft hover:border-accent hover:text-ink"
      >
        <Plus size={15} /> Add column
      </button>
    );
  return (
    <input
      autoFocus
      aria-label="New column name"
      value={name}
      onChange={(e) => setName(e.target.value)}
      onBlur={() => finish(true)}
      onKeyDown={(e) => {
        if (e.key === "Enter") finish(true);
        if (e.key === "Escape") finish(false);
      }}
      placeholder="Column name, then Enter"
      className="w-[var(--lane-width)] shrink-0 animate-fade-in rounded-card border border-accent bg-surface px-3 py-2.5 outline-none"
    />
  );
}
