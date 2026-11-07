import { Ban, CalendarDays, Check, ClipboardCheck, CornerLeftUp, FileText, Flag, Lightbulb, Link2, ListChecks, MessageSquare, Sparkles, Trash2, User, X } from "lucide-react";
import { useEffect, useState, type ReactNode } from "react";
import { Link, useNavigate } from "react-router-dom";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { ConfirmDialog } from "@/components/ui/confirm-dialog";
import { CopyButton } from "@/components/ui/copy-button";
import { Dialog } from "@/components/ui/dialog";
import { api } from "@/lib/api";
import { useMe } from "@/lib/auth";
import { PRIORITIES } from "@/lib/filters";
import { rememberTask } from "@/lib/recent";
import { sentenceCase } from "@/lib/links";
import { useAssignees, useInvalidating, useMilestones, useTaskActivity, useTaskParent, useTaskSessions } from "@/lib/queries";
import type { Activity, BoardView, FieldDef, FieldValue, Priority, Task, TaskRef } from "@/lib/types";
import { cn } from "@/lib/utils";
import { FieldInput } from "./FieldInput";
import { InlineAdd, InlineMarkdown, InlineText, PickBadge } from "./Inline";
import { STATUS_LABEL, STATUS_TONE } from "../sessions/Sessions";
import { TaskComments } from "./TaskComments";
import { TaskSubtasks } from "./TaskSubtasks";
import { SideSection, TaskBar, TaskColumns } from "./TaskLayout";
import { PullRequestsEditor, TaskLinksEditor } from "./TaskLinksEditor";

const formatDay = (iso: string) =>
  new Date(`${iso}T00:00:00`).toLocaleDateString(undefined, { year: "numeric", month: "short", day: "numeric" });
const formatMoment = (iso: string) =>
  new Date(iso).toLocaleString(undefined, { month: "short", day: "numeric", hour: "numeric", minute: "2-digit" });

function Section({ title, icon, children }: { title: string; icon: ReactNode; children: ReactNode }) {
  return (
    <section className="flex flex-col gap-2">
      <h3 className="flex items-center gap-1.5 text-[13px] font-bold tracking-wide text-ink-soft uppercase">
        {icon}
        {title}
      </h3>
      {children}
    </section>
  );
}

function Fact({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div className="flex min-w-0 items-baseline justify-between gap-3">
      <dt className="shrink-0 text-xs text-ink-soft">{label}</dt>
      <dd className="flex min-w-0 flex-wrap items-center justify-end gap-1.5 text-right">{children}</dd>
    </div>
  );
}

function HistoryList({ entries }: { entries: Activity[] }) {
  return (
    <ol className="flex flex-col gap-2.5 border-l border-line pl-3">
      {entries.map((e) => (
        <li key={e.id} className="relative text-xs">
          <span
            className={cn(
              "absolute top-1.5 -left-[1.1rem] h-1.5 w-1.5 rounded-full",
              e.actor === "claude" ? "bg-claude" : "bg-ink-soft",
            )}
          />
          <p className="leading-snug break-words text-ink">{e.summary}</p>
          <p className="text-ink-soft">
            {e.actor_name ?? "before accounts"}
            {e.actor === "claude" && " via Claude"} · {formatMoment(e.created_at)}
          </p>
        </li>
      ))}
    </ol>
  );
}

/** The latest two changes; the rest opens in its own dialog. */
const RELATION_LABEL = { created: "created", worked_on: "worked on", completed: "completed" } as const;

/** The Claude sessions that touched this task (TT-025); nothing when there are none. */
function TaskSessions({ task }: { task: Task }) {
  const { data: sessions = [] } = useTaskSessions(task.id);
  if (sessions.length === 0) return null;
  return (
    <SideSection title="Claude sessions">
      <section aria-label="Claude sessions">
        <ul className="flex flex-col gap-1.5 text-sm">
          {sessions.map((s) => (
            <li key={`${s.id}-${s.relation}`} className="flex flex-wrap items-baseline gap-x-2">
              <Link to={`/sessions?session=${s.external_session_id}`} className="flex items-center gap-1 underline">
                <Sparkles size={12} className="text-claude" />
                {s.title || `Session ${s.external_session_id.slice(0, 8)}`}
              </Link>
              <span className="text-xs text-ink-soft">{RELATION_LABEL[s.relation]}</span>
              <span className={cn("text-xs", STATUS_TONE[s.status])}>{STATUS_LABEL[s.status]}</span>
              <span className="text-xs text-ink-soft">{formatMoment(s.started_at)}</span>
            </li>
          ))}
        </ul>
      </section>
    </SideSection>
  );
}

function History({ task }: { task: Task }) {
  const { data: entries = [] } = useTaskActivity(task.id);
  const [all, setAll] = useState(false);
  if (entries.length === 0) return <p className="text-ink-soft">Nothing recorded yet.</p>;
  return (
    <>
      <HistoryList entries={entries.slice(0, 2)} />
      {entries.length > 2 && (
        <button
          type="button"
          onClick={() => setAll(true)}
          className="self-start text-xs font-semibold text-accent underline underline-offset-2 hover:brightness-90"
        >
          View full history ({entries.length})
        </button>
      )}
      <Dialog open={all} onOpenChange={setAll} title="Task history">
        <div className="flex flex-col gap-4">
          <div className="mr-8">
            <p className="font-mono text-xs text-ink-soft">{task.key}</p>
            <h2 className="text-lg font-bold">History</h2>
            <p className="text-ink-soft">{task.title}</p>
          </div>
          <div className="max-h-[60vh] overflow-y-auto pr-1 pl-2">
            <HistoryList entries={entries} />
          </div>
        </div>
      </Dialog>
    </>
  );
}

/** A custom field's value; click it to change it. */
function InlineField({
  def,
  value,
  onSave,
}: {
  def: FieldDef;
  value: FieldValue | undefined;
  onSave: (next: FieldValue | null) => void;
}) {
  const [editing, setEditing] = useState(false);
  const [draft, setDraft] = useState<FieldValue | undefined>(value);
  const commit = (next: FieldValue | undefined) => {
    setEditing(false);
    if (next !== value) onSave(next === undefined || next === "" ? null : next);
  };

  if (editing)
    return (
      <div
        className="w-40"
        onBlur={(e) => !e.currentTarget.contains(e.relatedTarget as Node) && commit(draft)}
        onKeyDown={(e) => {
          if (e.key === "Enter") commit(draft);
          if (e.key === "Escape") setEditing(false);
        }}
      >
        <FieldInput
          def={def}
          value={draft}
          onChange={(next) => {
            setDraft(next);
            if (def.type === "select" || def.type === "checkbox") commit(next);
          }}
        />
      </div>
    );

  const text = value === undefined ? null : def.type === "checkbox" ? (value ? "Yes" : "No") : String(value);
  return (
    <button
      type="button"
      aria-label={`${def.label}: ${text ?? "not set"}. Click to edit`}
      onClick={() => {
        setDraft(value);
        setEditing(true);
      }}
      className="max-w-full rounded-chip px-1.5 py-0.5 hover:bg-surface"
    >
      {text === null ? (
        <span className="text-ink-soft">Not set</span>
      ) : def.type === "select" ? (
        <Badge color={def.options.find((o) => o.value === value)?.color ?? "var(--ink-soft)"}>{text}</Badge>
      ) : (
        <span className="truncate">{text}</span>
      )}
    </button>
  );
}

/** A date shown as a badge: click it to pick another day, the cross clears it. */
function DateProperty({
  label,
  value,
  overdue = false,
  onChange,
}: {
  label: string;
  value: string | null;
  overdue?: boolean;
  onChange: (next: string | null) => void;
}) {
  return (
    <span className="relative inline-flex items-center gap-0.5">
      <span className="relative inline-flex">
        {value ? (
          <Badge tone={overdue ? "danger" : "neutral"} icon={<CalendarDays size={12} />} className="cursor-pointer">
            {overdue ? "Overdue · " : ""}
            {formatDay(value)}
          </Badge>
        ) : (
          <span className="inline-flex items-center gap-1 rounded-full border border-dashed border-line px-2.5 py-0.5 text-xs text-ink-soft">
            <CalendarDays size={12} /> Set date
          </span>
        )}
        <input
          type="date"
          aria-label={label}
          value={value ?? ""}
          onChange={(e) => onChange(e.target.value || null)}
          onClick={(e) => e.currentTarget.showPicker?.()}
          className="absolute inset-0 h-full w-full cursor-pointer opacity-0"
        />
      </span>
      {value && (
        <button
          type="button"
          aria-label={`Clear ${label.toLowerCase()}`}
          onClick={() => onChange(null)}
          className="rounded-full p-0.5 text-ink-soft hover:bg-surface-2 hover:text-ink"
        >
          <X size={12} />
        </button>
      )}
    </span>
  );
}

/**
 * Who the task is for (TT-041): the board's editors and admins, or nobody. An assignee who has
 * since lost access stays, marked "no access".
 */
function AssigneePicker({
  task,
  boardId,
  onChange,
}: {
  task: Task;
  boardId: number;
  onChange: (assigneeId: number | null) => void;
}) {
  const { data: candidates = [] } = useAssignees(boardId);
  const options = [
    { value: "", label: "Unassigned" },
    ...candidates.map((c) => ({ value: String(c.id), label: c.username })),
  ];
  if (task.assignee_id !== null && !candidates.some((c) => c.id === task.assignee_id))
    options.push({ value: String(task.assignee_id), label: `${task.assignee} (no access)` });
  return (
    <span className="inline-flex items-center gap-1.5">
      <PickBadge
        label="Assignee"
        value={String(task.assignee_id ?? "")}
        options={options}
        onChange={(v) => onChange(v ? Number(v) : null)}
        color={task.assignee ? "var(--accent)" : "var(--ink-soft)"}
        icon={<User size={12} />}
      >
        {task.assignee ?? "Unassigned"}
      </PickBadge>
      {task.assignee && !task.assignee_access && (
        <Badge tone="danger" title="This person can no longer see the task">
          no access
        </Badge>
      )}
    </span>
  );
}

function TaskDetails({
  task,
  view,
  onClose,
  onOpenTask,
}: {
  task: Task;
  view: BoardView;
  onClose: () => void;
  onOpenTask: (other: TaskRef) => void;
}) {
  const navigate = useNavigate();
  const [confirmDelete, setConfirmDelete] = useState(false);
  const keys = ["board", "idea", "links", "activity", "roadmap", "my-work"];
  const patch = useInvalidating((data: Parameters<typeof api.updateTask>[1]) => api.updateTask(task.id, data), keys);
  const moveColumn = useInvalidating((columnId: number) => api.moveTask(task.id, { column_id: columnId }), keys);
  const moveBoard = useInvalidating(async (slug: string) => {
    const target = await api.boardView(view.project.slug, slug);
    await api.moveTask(task.id, { column_id: target.columns[0].id });
    navigate(`/p/${view.project.slug}/b/${slug}?task=${task.id}`);
  }, keys);
  const remove = useInvalidating(() => api.deleteTask(task.id), ["board", "links", "my-work"]);

  const { data: parent } = useTaskParent(task.id, task.parent_id !== null);
  const isAdmin = view.project.my_role === "admin";
  const { data: milestones = [] } = useMilestones(view.project.id, isAdmin);
  const column = view.columns.find((c) => c.id === task.column_id);
  const tagColors = Object.fromEntries(view.tags.map((t) => [t.name, t.color]));
  const overdue = task.due_date !== null && new Date(`${task.due_date}T23:59:59`) < new Date();
  const error = patch.error ?? moveColumn.error ?? moveBoard.error;
  const username = useMe()?.username;
  // Recent in the ⌘K palette (TT-046): the dialogs this account opened in this browser.
  useEffect(() => {
    if (username)
      rememberTask(username, {
        id: task.id,
        key: task.key,
        title: task.title,
        project_slug: view.project.slug,
        board_slug: view.board.slug,
      });
  }, [username, task.id, task.key, task.title, view.project.slug, view.board.slug]);

  const main = (
    <>
      <header className="flex flex-col gap-1.5">
        {parent && (
          <button
            type="button"
            onClick={() => onOpenTask(parent)}
            className="flex w-fit max-w-full items-center gap-1 rounded px-1 py-0.5 text-xs text-ink-soft hover:bg-surface-2 hover:text-ink"
          >
            <CornerLeftUp size={12} className="shrink-0" />
            <span className="truncate">
              Subtask of {parent.key} {parent.title}
            </span>
          </button>
        )}
        <h2 className="font-[family-name:var(--font-display)] text-2xl leading-tight font-bold">
          <InlineText label="Title" value={task.title} onSave={(title) => patch.mutateAsync({ title })} />
        </h2>
      </header>

      <Section title="Description" icon={<FileText size={14} />}>
        <InlineMarkdown
          label="Description"
          value={task.description}
          empty="No description yet. Click to write one."
          onSave={(description) => patch.mutateAsync({ description })}
        />
      </Section>

      <Section title="Output" icon={<ClipboardCheck size={14} />}>
        <InlineMarkdown
          label="Output"
          value={task.output}
          empty="No output yet. Click to write down what the work produced."
          onSave={(output) => patch.mutateAsync({ output })}
          frame={(content) => (
            <div className="rounded-card border border-line border-l-[3px] border-l-ok bg-surface-2/50 px-4 py-3">
              {content}
            </div>
          )}
        />
      </Section>

      {task.parent_id === null && (
        <Section title="Subtasks" icon={<ListChecks size={14} />}>
          <TaskSubtasks task={task} boardId={view.board.id} tagColors={tagColors} onOpen={onOpenTask} />
        </Section>
      )}

      <Section title="Linked tasks" icon={<Link2 size={14} />}>
        <TaskLinksEditor task={task} onOpen={onOpenTask} />
      </Section>

      <Section title="Comments" icon={<MessageSquare size={14} />}>
        <TaskComments taskId={task.id} />
      </Section>

      {error && <p className="text-prio-urgent">{error.message}</p>}
    </>
  );

  const side = (
    <>
      <SideSection title="Properties">
        <dl className="flex flex-col gap-2">
          <Fact label="Key">
            <CopyButton
              plain
              value={task.key}
              ariaLabel={`Task key ${task.key}. Click to copy`}
              iconSize={11}
              className="inline-flex w-fit items-center gap-1 rounded px-1 py-0.5 font-mono text-xs font-semibold text-ink-soft hover:bg-surface hover:text-ink"
            >
              {task.key}
            </CopyButton>
          </Fact>
          <Fact label="Status">
            <PickBadge
              label="Column"
              value={String(task.column_id)}
              options={view.columns.map((c) => ({ value: String(c.id), label: c.name }))}
              onChange={(v) => moveColumn.mutate(Number(v))}
              color={column?.color ?? "var(--ink-soft)"}
              icon={column?.is_done ? <Check size={12} className="text-ok" aria-label="Done" /> : undefined}
            >
              {column?.name ?? "?"}
            </PickBadge>
          </Fact>
          <Fact label="Assignee">
            <AssigneePicker task={task} boardId={view.board.id} onChange={(assignee_id) => patch.mutate({ assignee_id })} />
          </Fact>
          <Fact label="Priority">
            <PickBadge
              label="Priority"
              value={task.priority}
              options={PRIORITIES.map((p) => ({ value: p, label: sentenceCase(p) }))}
              onChange={(v) => patch.mutate({ priority: v as Priority })}
              color={`var(--prio-${task.priority})`}
            >
              {sentenceCase(task.priority)}
            </PickBadge>
          </Fact>
          <Fact label="Start">
            <DateProperty label="Start date" value={task.start_date} onChange={(start_date) => patch.mutate({ start_date })} />
          </Fact>
          <Fact label="Due">
            <DateProperty label="Due date" value={task.due_date} overdue={overdue} onChange={(due_date) => patch.mutate({ due_date })} />
          </Fact>
          <Fact label="Milestone">
            {isAdmin ? (
              <PickBadge
                label="Milestone"
                value={String(task.milestone_id ?? "")}
                options={[
                  { value: "", label: "No milestone" },
                  ...milestones.map((m) => ({ value: String(m.id), label: `${m.name} · ${formatDay(m.target_date)}` })),
                ]}
                onChange={(v) => patch.mutate({ milestone_id: v ? Number(v) : null })}
                color={task.milestone ? "var(--accent)" : "var(--ink-soft)"}
                icon={<Flag size={12} />}
              >
                {task.milestone?.name ?? "None"}
              </PickBadge>
            ) : task.milestone ? (
              <span title="Only project admins can change the milestone">
                {task.milestone.name} · {formatDay(task.milestone.target_date)}
              </span>
            ) : (
              <span className="text-ink-soft">None</span>
            )}
          </Fact>
          {task.blocked && (
            <Fact label="Blocked">
              <Badge tone="danger" icon={<Ban size={12} />} title="Blocked by a task that is not done yet">
                By an open task
              </Badge>
            </Fact>
          )}
        </dl>
        <div className="mt-1 flex flex-wrap items-center gap-1.5">
          {task.tags.map((t) => (
            <span key={t} className="group/tag relative inline-flex">
              <Badge color={tagColors[t] ?? "var(--ink-soft)"}>{t}</Badge>
              <button
                type="button"
                aria-label={`Remove tag ${t}`}
                onClick={() => patch.mutate({ tags: task.tags.filter((x) => x !== t) })}
                className="absolute -top-1.5 -right-1.5 hidden h-4 w-4 place-items-center rounded-full border border-line bg-surface text-ink-soft group-hover/tag:grid hover:text-ink"
              >
                <X size={10} />
              </button>
            </span>
          ))}
          <InlineAdd
            label="Tag"
            placeholder="New tag"
            onAdd={(tag) => !task.tags.includes(tag) && patch.mutate({ tags: [...task.tags, tag] })}
          />
        </div>
      </SideSection>

      <SideSection title="Pull requests">
        <PullRequestsEditor
          value={task.pull_requests}
          onChange={(pull_requests) => patch.mutate({ pull_requests })}
        />
      </SideSection>

      {view.fields.length > 0 && (
        <SideSection title="Details">
          <dl className="flex flex-col gap-1.5">
            {view.fields.map((def) => (
              <Fact key={def.key} label={def.label}>
                <InlineField
                  def={def}
                  value={task.fields[def.key]}
                  onSave={(next) => patch.mutate({ fields: { [def.key]: next } })}
                />
              </Fact>
            ))}
          </dl>
        </SideSection>
      )}

      <SideSection title="Created">
        <dl className="flex flex-col gap-2">
          <Fact label="By">
            {task.source === "mcp" ? (
              <Badge tone="claude" icon={<Sparkles size={12} />}>
                Claude
              </Badge>
            ) : (
              <Badge icon={<User size={12} />}>You</Badge>
            )}
          </Fact>
          <Fact label="On">{formatMoment(task.created_at)}</Fact>
          <Fact label="Updated">{formatMoment(task.updated_at)}</Fact>
          {task.idea_id && (
            <Fact label="From">
              <Link to={`/p/${view.project.slug}/ideas?idea=${task.idea_id}`} className="flex items-center gap-1 underline">
                <Lightbulb size={13} /> idea #{task.idea_id}
              </Link>
            </Fact>
          )}
        </dl>
      </SideSection>

      <TaskSessions task={task} />

      <SideSection title="History">
        <History task={task} />
      </SideSection>
    </>
  );

  return (
    <>
      <TaskBar
        left={
          <>
            <span className="h-2 w-2 shrink-0 rounded-full" style={{ background: view.project.color }} />
            <span className="truncate">{view.project.name}</span>
            <span>›</span>
            <select
              aria-label="Board"
              value={view.board.slug}
              onChange={(e) => moveBoard.mutate(e.target.value)}
              className="max-w-40 cursor-pointer truncate rounded bg-transparent py-0.5 hover:bg-surface-2"
            >
              {view.boards.map((b) => (
                <option key={b.id} value={b.slug}>
                  {b.name}
                </option>
              ))}
            </select>
          </>
        }
        actions={
          <Button variant="ghost" size="icon" aria-label="Delete task" title="Delete task" onClick={() => setConfirmDelete(true)}>
            <Trash2 size={15} />
          </Button>
        }
      />
      <div className="p-6 max-md:p-4">
        <TaskColumns main={main} side={side} />
      </div>
      <ConfirmDialog
        open={confirmDelete}
        onClose={() => setConfirmDelete(false)}
        title={`Delete ${task.key} “${task.title}”?`}
        confirmLabel="Delete task"
        pending={remove.isPending}
        error={remove.error}
        onConfirm={() => remove.mutate(undefined, { onSuccess: onClose })}
      >
        <p>This permanently deletes the task, along with its links to other tasks. This cannot be undone.</p>
      </ConfirmDialog>
    </>
  );
}

/** Everything about a task in one place: click any part of it to change it, there is no separate edit mode. */
export function TaskDialog({
  task,
  view,
  onClose,
  onOpenTask,
}: {
  task: Task | null;
  view: BoardView;
  onClose: () => void;
  onOpenTask: (other: TaskRef) => void;
}) {
  return (
    <Dialog open={task !== null} onOpenChange={(open) => !open && onClose()} title="Task details" xl flush>
      {task && <TaskDetails key={task.id} task={task} view={view} onClose={onClose} onOpenTask={onOpenTask} />}
    </Dialog>
  );
}
