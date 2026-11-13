import { CalendarDays, ChevronRight, Inbox } from "lucide-react";
import { type ReactNode, useEffect, useId, useMemo, useState } from "react";
import { useNavigate, useSearchParams } from "react-router-dom";
import { api } from "@/lib/api";
import { useMe } from "@/lib/auth";
import { filtersToParams, matches, paramsToFilters } from "@/lib/filters";
import { useBoardView, useInvalidating, useMyWork } from "@/lib/queries";
import { useDialogParam, useSetSearchParam } from "@/lib/searchParams";
import type { Filters, HomeData, MyBoard, MyWorkStatus, Task, TagInfo } from "@/lib/types";
import { cn } from "@/lib/utils";
import { BoardContext } from "../board/context";
import { DraftMarker } from "../board/DraftParts";
import { FilterBar } from "../board/FilterBar";
import { AssigneeBadge } from "../board/TaskCard";
import { TaskDialog } from "../board/TaskDialog";
import { ATTENTION, attentionOf } from "./Attention";
import { useFoldedGroups } from "./groups";

const STATUSES: MyWorkStatus[] = ["open", "done", "all"];
// Kept when the filters change: they are the page's own parameters, not filters.
const PAGE_PARAMS = ["status", "group", "task", "attention", "numbers"];
// What a move changes: the list, the boards, and Home's highlights and cards.
export const AFFECTED = ["my-work", "board", "home"];
// A group shows this many rows, then "Show N more" (TT-068, D8).
const PAGE = 5;
// A list longer than this, grouped by due date, starts with Later and No due date folded (D9).
const LONG = 15;

const PRIORITY_DOT: Record<Task["priority"], string> = {
  low: "bg-prio-low",
  medium: "bg-prio-medium",
  high: "bg-prio-high",
  urgent: "bg-prio-urgent",
};

const segment = (on: boolean) =>
  cn("rounded-[7px] px-2.5 py-1 text-xs transition-colors", on ? "bg-surface text-ink shadow-[0_1px_2px_var(--line)]" : "text-ink-soft hover:text-ink");

const toolbarLink = "py-1 text-ink-soft underline-offset-2 hover:text-ink hover:underline";

/** Overdue, today, this week (7 days), later, no date: the local day decides (TT-041, D6). */
const BUCKETS = ["Overdue", "Today", "This week", "Later", "No due date"] as const;
const startOfToday = () => {
  const today = new Date();
  today.setHours(0, 0, 0, 0);
  return today.getTime();
};
function bucketOf(task: Task): (typeof BUCKETS)[number] {
  if (!task.due_date) return "No due date";
  const today = startOfToday();
  const due = new Date(`${task.due_date}T00:00:00`).getTime();
  if (due < today) return "Overdue";
  if (due === today) return "Today";
  return due <= today + 7 * 86_400_000 ? "This week" : "Later";
}

const shortDate = (iso: string) => new Date(`${iso}T00:00:00`).toLocaleDateString(undefined, { month: "short", day: "numeric" });

/** One task as a dense row (TT-066): the row opens the dialog; the column picker sits on the right. */
function Row({
  task,
  board,
  showWhere,
  onOpen,
  onMove,
}: {
  task: Task;
  board: MyBoard;
  showWhere: boolean;
  onOpen: () => void;
  onMove: (columnId: number) => void;
}) {
  const column = board.columns.find((c) => c.id === task.column_id);
  const overdue = task.due_date !== null && new Date(`${task.due_date}T00:00:00`).getTime() < startOfToday() && !column?.is_done;
  return (
    <li className="group flex min-w-0 items-center gap-2 border-b border-line/60 px-2 last:border-b-0 hover:bg-surface-2/60">
      <button
        type="button"
        onClick={onOpen}
        aria-label={`Open ${task.key} ${task.title}`}
        className="flex min-h-10 min-w-0 flex-1 items-center gap-2.5 py-1.5 text-left"
      >
        <span title={`${task.priority} priority`} className={cn("h-2 w-2 shrink-0 rounded-full", PRIORITY_DOT[task.priority])} />
        <span className="min-w-[4.5rem] shrink-0 font-mono text-[11px] whitespace-nowrap text-ink-soft max-md:hidden">{task.key}</span>
        <span className={cn("min-w-0 flex-1 truncate text-sm", column?.is_done && "text-ink-soft line-through")}>{task.title}</span>
        <DraftMarker prefix={`task:${task.id}:`} />
        {task.blocked && <span className="shrink-0 rounded-full bg-prio-urgent/15 px-1.5 text-[11px] font-semibold text-ink">Blocked</span>}
        {showWhere && (
          <span className="max-w-40 shrink-0 truncate rounded-full bg-surface-2 px-2 py-0.5 text-[11px] text-ink-soft max-md:hidden">
            {board.personal ? "Personal" : board.project_name} › {board.name}
          </span>
        )}
        {task.due_date && (
          <span
            className={cn(
              "inline-flex shrink-0 items-center gap-1 text-[11px] tabular-nums",
              overdue ? "font-semibold text-prio-urgent" : "text-ink-soft",
            )}
          >
            <CalendarDays size={11} aria-hidden /> {shortDate(task.due_date)}
          </span>
        )}
        <AssigneeBadge task={task} />
      </button>
      {board.can_write ? (
        <select
          aria-label={`Column of ${task.title}`}
          value={task.column_id}
          onChange={(e) => onMove(Number(e.target.value))}
          className="w-28 shrink-0 cursor-pointer truncate rounded-chip border border-transparent bg-transparent px-1 py-0.5 text-xs text-ink-soft hover:border-line hover:text-ink max-md:w-24"
        >
          {board.columns.map((c) => {
            // The server's answer for this task (TT-056): picking such a column shows why instead of moving.
            const refused = task.refused?.[c.id];
            return (
              <option key={c.id} value={c.id} title={refused?.join("; ")}>
                {refused?.length ? `${c.name} (not allowed)` : c.name}
              </option>
            );
          })}
        </select>
      ) : (
        <span className="w-28 shrink-0 truncate px-1 text-xs text-ink-soft max-md:w-24" title="Your role on this board does not allow moving cards">
          {column?.name}
        </span>
      )}
    </li>
  );
}

/** A small sticky heading over a group of rows (project → board, or a due-date bucket). The heading is a
 * button that folds the group and always shows how many tasks it holds (TT-068); a long group shows its
 * first rows and "Show N more". */
function Group({
  title,
  color,
  rows,
  folded,
  onToggle,
}: {
  title: string;
  color?: string;
  rows: ReactNode[];
  folded: boolean;
  onToggle: () => void;
}) {
  const list = useId();
  const [all, setAll] = useState(false);
  const shown = all ? rows : rows.slice(0, PAGE);
  return (
    <div role="group" aria-label={title} className="flex flex-col">
      <h3 className="sticky top-0 z-10 border-b border-line bg-surface text-xs font-semibold text-ink-soft">
        <button
          type="button"
          aria-expanded={!folded}
          aria-controls={list}
          onClick={onToggle}
          className="flex w-full items-center gap-2 px-2 pt-3 pb-1.5 text-left hover:text-ink max-md:min-h-11 max-md:pt-1.5"
        >
          <ChevronRight size={13} aria-hidden className={cn("shrink-0 transition-transform", !folded && "rotate-90")} />
          {color && <span className="h-2 w-2 shrink-0 rounded-full" style={{ background: color }} />}
          <span className="min-w-0 truncate">{title}</span>
          <span className="shrink-0 font-normal tabular-nums">· {rows.length}</span>
        </button>
      </h3>
      <ul id={list} hidden={folded} className="flex flex-col">
        {shown}
        {rows.length > PAGE && (
          <li>
            <button
              type="button"
              onClick={() => setAll(!all)}
              className="w-full px-2 py-1.5 text-left text-xs text-ink-soft underline-offset-2 hover:text-ink hover:underline max-md:min-h-11"
            >
              {all ? "Show fewer" : `Show ${rows.length - PAGE} more`}
            </button>
          </li>
        )}
      </ul>
    </div>
  );
}

/** Home's My tasks (TT-064, TT-066): everything assigned to me where I can see it plus my personal tasks
 * (what My work was, TT-041), as dense rows under one toolbar; the strip above narrows it (`attention`). */
export function MyTasks({ highlights }: { highlights: HomeData["highlights"] | undefined }) {
  const [params, setParams] = useSearchParams();
  const setParam = useSetSearchParam();
  const wanted = params.get("status") as MyWorkStatus;
  const status = STATUSES.includes(wanted) ? wanted : "open";
  const byDue = params.get("group") === "due";
  const attention = attentionOf(params);
  const filters = useMemo(() => paramsToFilters(params), [params]);
  const me = useMe()?.username;
  const folds = useFoldedGroups(me ?? "");
  const { data, isLoading, error } = useMyWork(status);
  const navigate = useNavigate();
  const move = useInvalidating((d: { id: number; column_id: number }) => api.moveTask(d.id, { column_id: d.column_id }), AFFECTED);

  const boardOf = useMemo(() => {
    const byColumn = new Map<number, MyBoard>();
    for (const b of data?.boards ?? []) for (const c of b.columns) byColumn.set(c.id, b);
    return byColumn;
  }, [data]);
  const picked = useMemo(
    () => (attention && highlights ? new Set(highlights[attention].map((t) => t.id)) : null),
    [attention, highlights],
  );
  const shown = useMemo(
    () =>
      (data?.tasks ?? []).filter(
        (t) => boardOf.has(t.column_id) && matches(t, filters, [], me) && (!picked || picked.has(t.id)),
      ),
    [data, boardOf, filters, me, picked],
  );
  const tags: TagInfo[] = useMemo(() => {
    const names = [...new Set((data?.tasks ?? []).flatMap((t) => t.tags))].sort();
    return names.map((name) => ({ name, color: null, count: 0 }));
  }, [data]);

  // ?task=ID opens that task in the usual dialog, with its own board's view.
  const openId = Number(params.get("task")) || null;
  const dialog = useDialogParam("task");
  const openTask = data?.tasks.find((t) => t.id === openId) ?? null;
  // A task that is not on this page (done, unassigned, out of reach) opens nothing (TT-057).
  useEffect(() => {
    if (openId && data && !openTask) dialog.drop();
  }, [openId, data, openTask, dialog]);
  const openBoard = openTask ? boardOf.get(openTask.column_id) : undefined;
  const { data: view } = useBoardView(openBoard?.project_slug ?? "", openBoard?.slug ?? "");
  const dialogTask = openTask && view ? (view.columns.flatMap((c) => c.tasks).find((t) => t.id === openTask.id) ?? openTask) : null;

  const setFilters = (next: Filters) => {
    const p = filtersToParams(next);
    const current = new URLSearchParams(window.location.search);
    for (const key of PAGE_PARAMS) if (current.get(key)) p.set(key, current.get(key) as string);
    setParams(p, { replace: true });
  };
  const row = (t: Task) => (
    <Row
      key={t.id}
      task={t}
      board={boardOf.get(t.column_id) as MyBoard}
      showWhere={byDue}
      onOpen={() => dialog.open(String(t.id))}
      onMove={(column_id) => move.mutate({ id: t.id, column_id })}
    />
  );

  // A tile shows only its tasks, so every group it leaves is open; the stored folds stay as they are (D11).
  const long = shown.length > LONG;
  const groupProps = (key: string, byDefault = false) => ({
    folded: !attention && folds.isFolded(key, byDefault),
    onToggle: () => folds.set([key], !folds.isFolded(key, byDefault)),
  });
  const groupKeys: string[] = [];

  let body: ReactNode;
  if (byDue) {
    body = BUCKETS.map((bucket) => {
      const here = shown.filter((t) => bucketOf(t) === bucket);
      if (!here.length) return null;
      groupKeys.push(`due:${bucket}`);
      const later = long && (bucket === "Later" || bucket === "No due date");
      return <Group key={bucket} {...groupProps(`due:${bucket}`, later)} title={bucket} rows={here.map(row)} />;
    });
  } else {
    // Project › board, in the server's order (project name, board position).
    const groups: { board: MyBoard; tasks: Task[] }[] = [];
    for (const t of shown) {
      const b = boardOf.get(t.column_id) as MyBoard;
      let g = groups.find((x) => x.board === b);
      if (!g) groups.push((g = { board: b, tasks: [] }));
      g.tasks.push(t);
    }
    body = groups.map(({ board: b, tasks }) => {
      groupKeys.push(`board:${b.id}`);
      return (
        <Group
          key={b.id}
          {...groupProps(`board:${b.id}`)}
          title={`${b.personal ? "Personal" : b.project_name} › ${b.name}`}
          color={b.project_color}
          rows={tasks.map(row)}
        />
      );
    });
  }

  const label = attention ? ATTENTION.find(([kind]) => kind === attention)?.[1] : null;
  return (
    <BoardContext.Provider value={{ fields: [], tagColors: {}, projectSlug: "" }}>
      <section aria-labelledby="home-tasks" className="flex min-w-0 flex-col rounded-card border border-line bg-surface">
        <header className="flex flex-wrap items-center gap-x-3 gap-y-2 border-b border-line px-4 py-3 max-md:px-3">
          <h2 id="home-tasks" className="mr-auto font-display text-lg font-bold">
            My tasks
            {data && <span className="ml-2 text-sm font-normal text-ink-soft tabular-nums">{shown.length}</span>}
          </h2>
          <div className="flex rounded-chip bg-surface-2 p-0.5" role="group" aria-label="Group by">
            <button type="button" aria-pressed={!byDue} className={segment(!byDue)} onClick={() => setParam("group", "")}>
              By project
            </button>
            <button type="button" aria-pressed={byDue} className={segment(byDue)} onClick={() => setParam("group", "due")}>
              By due date
            </button>
          </div>
          <select
            aria-label="Show"
            value={status}
            onChange={(e) => setParam("status", e.target.value === "open" ? "" : e.target.value)}
            className="h-7 cursor-pointer rounded-chip border border-line bg-surface px-2 text-xs text-ink"
          >
            <option value="open">Open tasks</option>
            <option value="done">Done tasks</option>
            <option value="all">All tasks</option>
          </select>
          <FilterBar compact filters={filters} onChange={setFilters} tags={tags} fields={[]} />
          {groupKeys.length > 0 && (
            <div className="flex gap-2 text-xs">
              <button type="button" className={toolbarLink} onClick={() => folds.set(groupKeys, true)}>
                Collapse all
              </button>
              <button type="button" className={toolbarLink} onClick={() => folds.set(groupKeys, false)}>
                Expand all
              </button>
            </div>
          )}
        </header>
        {label && (
          <p className="flex items-center gap-2 border-b border-line bg-surface-2/50 px-4 py-1.5 text-xs text-ink-soft max-md:px-3">
            Showing only: <span className="font-semibold text-ink">{label}</span>
            <button type="button" className="ml-auto underline hover:text-ink" onClick={() => setParam("attention", "")}>
              Show all
            </button>
          </p>
        )}
        <div className="flex flex-col px-2 pb-2 max-md:px-1">
          {isLoading && <p className="px-2 py-6 text-sm text-ink-soft">Loading your tasks…</p>}
          {error && <p className="px-2 py-3 text-prio-urgent">Couldn't load your tasks: {String(error)}</p>}
          {move.error && <p className="px-2 py-3 text-prio-urgent">{move.error.message}</p>}
          {data && shown.length === 0 && (
            <div className="flex flex-col items-center gap-1 px-4 py-10 text-center">
              <Inbox size={22} className="text-ink-soft" aria-hidden />
              <p className="font-medium">{data.tasks.length ? "No task matches." : "You're all caught up."}</p>
              <p className="max-w-sm text-sm text-ink-soft">
                {data.tasks.length
                  ? "Change the filters, or pick another tile above."
                  : "Tasks assigned to you, and the ones on your personal board, show up here."}
              </p>
            </div>
          )}
          {body}
        </div>
      </section>
      {view && (
        <TaskDialog
          task={dialogTask}
          view={view}
          onClose={dialog.close}
          onOpenTask={(other) => navigate(`/p/${view.project.slug}/b/${other.board_slug}?task=${other.id}`)}
        />
      )}
    </BoardContext.Provider>
  );
}
