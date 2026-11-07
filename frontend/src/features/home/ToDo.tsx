import { useEffect, useMemo, type ReactNode } from "react";
import { Link, useNavigate, useSearchParams } from "react-router-dom";
import { api } from "@/lib/api";
import { useMe } from "@/lib/auth";
import { filtersToParams, matches, paramsToFilters } from "@/lib/filters";
import { useBoardView, useInvalidating, useMyWork } from "@/lib/queries";
import { useDialogParam, useSetSearchParam } from "@/lib/searchParams";
import type { Filters, HighlightKind, HomeData, MyBoard, MyWorkStatus, Task, TagInfo } from "@/lib/types";
import { cn } from "@/lib/utils";
import { BoardContext } from "../board/context";
import { FilterBar } from "../board/FilterBar";
import { InlineAdd } from "../board/Inline";
import { CardBody } from "../board/TaskCard";
import { TaskDialog } from "../board/TaskDialog";
import { Block } from "./Block";

const STATUSES: MyWorkStatus[] = ["open", "done", "all"];
// Kept when the filters change: they are the page's own parameters, not filters.
const PAGE_PARAMS = ["status", "group", "task"];
// What a move changes: the list, the boards, and Home's highlights and cards.
const AFFECTED = ["my-work", "board", "home"];

const toggle = (on: boolean) =>
  cn(
    "rounded-chip px-2.5 py-1 text-xs",
    on ? "bg-ink text-bg" : "text-ink-soft hover:bg-surface-2 hover:text-ink",
  );

/** Overdue, this week (7 days), later, no date: the local day decides (TT-041, D6). */
const BUCKETS = ["Overdue", "This week", "Later", "No due date"] as const;
function bucketOf(task: Task): (typeof BUCKETS)[number] {
  if (!task.due_date) return "No due date";
  const today = new Date();
  today.setHours(0, 0, 0, 0);
  const due = new Date(`${task.due_date}T00:00:00`).getTime();
  if (due < today.getTime()) return "Overdue";
  return due <= today.getTime() + 7 * 86_400_000 ? "This week" : "Later";
}

const HIGHLIGHTS: [HighlightKind, string, string][] = [
  ["overdue", "Overdue", "text-prio-urgent"],
  ["due_today", "Due today", "text-prio-high"],
  ["due_week", "Due this week", "text-ink"],
  ["in_progress", "In progress", "text-ink"],
  ["blocked", "Blocked", "text-prio-urgent"],
  ["blocking", "Blocking others", "text-prio-high"],
];

/** What needs a look first (TT-064, D11): each task links to its own board, dialog open. */
function Highlights({ highlights }: { highlights: HomeData["highlights"] | undefined }) {
  if (!highlights) return null;
  const shown = HIGHLIGHTS.filter(([kind]) => highlights[kind].length > 0);
  if (!shown.length)
    return <p className="text-sm text-ink-soft">Nothing overdue, due this week, in progress or blocked.</p>;
  return (
    <ul aria-label="Highlights" className="grid grid-cols-[repeat(auto-fill,minmax(14rem,1fr))] gap-2">
      {shown.map(([kind, label, tone]) => (
        <li key={kind} className="flex min-w-0 flex-col gap-1 rounded-card border border-line bg-surface p-2.5">
          <span className={cn("flex items-baseline justify-between text-xs font-bold tracking-wide uppercase", tone)}>
            {label}
            <span className="tabular-nums">{highlights[kind].length}</span>
          </span>
          {highlights[kind].map((t) => (
            <Link
              key={t.id}
              to={`/p/${t.project_slug}/b/${t.board_slug}?task=${t.id}`}
              className="truncate text-sm text-ink hover:underline"
            >
              <span className="font-mono text-xs text-ink-soft">{t.key}</span> {t.title}
            </Link>
          ))}
        </li>
      ))}
    </ul>
  );
}

/** One task: its card opens the dialog; below it, where it is and (if I may) its column. */
function MyCard({
  task,
  board,
  onOpen,
  onMove,
}: {
  task: Task;
  board: MyBoard;
  onOpen: () => void;
  onMove: (columnId: number) => void;
}) {
  const column = board.columns.find((c) => c.id === task.column_id);
  return (
    <li className="flex flex-col gap-1">
      <button type="button" onClick={onOpen} aria-label={`Open ${task.key} ${task.title}`} className="text-left">
        <CardBody task={task} />
      </button>
      <div className="flex items-center justify-between gap-2 px-1 text-[11px] text-ink-soft">
        <span className="truncate">
          {board.personal ? "Personal" : board.project_name} › {board.name}
        </span>
        {board.can_write ? (
          <select
            aria-label={`Column of ${task.title}`}
            value={task.column_id}
            onChange={(e) => onMove(Number(e.target.value))}
            className="max-w-36 cursor-pointer truncate rounded bg-transparent py-0.5 hover:bg-surface-2"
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
          <span title="Your role on this board does not allow moving cards">{column?.name}</span>
        )}
      </div>
    </li>
  );
}

function Group({ title, color, children }: { title: string; color?: string; children: ReactNode }) {
  return (
    <section className="flex flex-col gap-2">
      <h3 className="flex items-center gap-2 text-base font-bold">
        {color && <span className="h-2.5 w-2.5 rounded-full" style={{ background: color }} />}
        {title}
      </h3>
      {children}
    </section>
  );
}

const grid = "grid grid-cols-[repeat(auto-fill,minmax(16rem,1fr))] gap-3";

/** Home's To do (TT-064): what My work was (TT-041), everything assigned to me where I can see it
 * plus my personal tasks, with the highlights above it. */
export function ToDo({ highlights }: { highlights: HomeData["highlights"] | undefined }) {
  const [params, setParams] = useSearchParams();
  const setParam = useSetSearchParam();
  const wanted = params.get("status") as MyWorkStatus;
  const status = STATUSES.includes(wanted) ? wanted : "open";
  const byDue = params.get("group") === "due";
  const filters = useMemo(() => paramsToFilters(params), [params]);
  const me = useMe()?.username;
  const { data, isLoading, error } = useMyWork(status);
  const navigate = useNavigate();
  const move = useInvalidating((d: { id: number; column_id: number }) => api.moveTask(d.id, { column_id: d.column_id }), AFFECTED);
  const add = useInvalidating((d: { project_id: number; title: string }) => api.createTask(d), AFFECTED);

  const boardOf = useMemo(() => {
    const byColumn = new Map<number, MyBoard>();
    for (const b of data?.boards ?? []) for (const c of b.columns) byColumn.set(c.id, b);
    return byColumn;
  }, [data]);
  const shown = useMemo(
    () => (data?.tasks ?? []).filter((t) => boardOf.has(t.column_id) && matches(t, filters, [], me)),
    [data, boardOf, filters, me],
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
  const card = (t: Task) => {
    const board = boardOf.get(t.column_id) as MyBoard;
    return (
      <MyCard
        key={t.id}
        task={t}
        board={board}
        onOpen={() => dialog.open(String(t.id))}
        onMove={(column_id) => move.mutate({ id: t.id, column_id })}
      />
    );
  };

  let body: ReactNode;
  if (byDue) {
    body = BUCKETS.map((bucket) => {
      const here = shown.filter((t) => bucketOf(t) === bucket);
      return here.length ? (
        <Group key={bucket} title={bucket}>
          <ul className={grid}>{here.map(card)}</ul>
        </Group>
      ) : null;
    });
  } else {
    // Project, then board, in the server's order (project name, board position).
    const projects: { id: number; name: string; color: string; boards: MyBoard[] }[] = [];
    for (const t of shown) {
      const b = boardOf.get(t.column_id) as MyBoard;
      let p = projects.find((x) => x.id === b.project_id);
      if (!p) projects.push((p = { id: b.project_id, name: b.personal ? "Personal" : b.project_name, color: b.project_color, boards: [] }));
      if (!p.boards.includes(b)) p.boards.push(b);
    }
    body = projects.map((p) => (
      <Group key={p.id} title={p.name} color={p.color}>
        {p.boards.map((b) => (
          <div key={b.id} className="flex flex-col gap-2">
            <h4 className="text-[13px] font-bold tracking-wide text-ink-soft uppercase">{b.name}</h4>
            <ul className={grid}>{shown.filter((t) => boardOf.get(t.column_id) === b).map(card)}</ul>
          </div>
        ))}
      </Group>
    ));
  }

  const controls = (
    <>
      <div className="flex items-center gap-1" role="group" aria-label="Group by">
        <button type="button" aria-pressed={!byDue} className={toggle(!byDue)} onClick={() => setParam("group", "")}>
          By project
        </button>
        <button type="button" aria-pressed={byDue} className={toggle(byDue)} onClick={() => setParam("group", "due")}>
          By due date
        </button>
      </div>
      <label className="flex items-center gap-1.5 text-xs text-ink-soft">
        Show
        <select
          aria-label="Show"
          value={status}
          onChange={(e) => setParam("status", e.target.value === "open" ? "" : e.target.value)}
          className="cursor-pointer rounded-chip border border-line bg-surface px-2 py-1 text-xs text-ink"
        >
          <option value="open">Open tasks</option>
          <option value="done">Done tasks</option>
          <option value="all">All tasks</option>
        </select>
      </label>
      {data && (
        <InlineAdd
          label="New personal task"
          placeholder="What do you need to do?"
          onAdd={(title) => add.mutate({ project_id: data.personal.id, title })}
        />
      )}
    </>
  );

  return (
    <BoardContext.Provider value={{ fields: [], tagColors: {}, projectSlug: "" }}>
      <Block id="home-todo" title="To do" actions={controls}>
        <Highlights highlights={highlights} />
        <div className="[&>div]:px-0">
          <FilterBar filters={filters} onChange={setFilters} tags={tags} fields={[]} />
        </div>
        <div className="flex flex-col gap-6">
          {isLoading && <p className="text-ink-soft">Loading your work…</p>}
          {error && <p className="text-prio-urgent">Couldn't load your work: {String(error)}</p>}
          {(move.error ?? add.error) && <p className="text-prio-urgent">{(move.error ?? add.error)?.message}</p>}
          {data && shown.length === 0 && (
            <p className="text-ink-soft">
              Nothing here. Tasks assigned to you, and the tasks of your personal board, show up in this list.
            </p>
          )}
          {body}
        </div>
      </Block>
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
