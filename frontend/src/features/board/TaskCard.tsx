import { useSortable } from "@dnd-kit/sortable";
import { CSS } from "@dnd-kit/utilities";
import { Ban, CalendarDays, Check, CornerLeftUp, FileText, GitPullRequest, Link2, ListChecks, Sparkles } from "lucide-react";
import type { ReactNode, SyntheticEvent } from "react";
import type { Column, FieldDef, FieldValue, Task } from "@/lib/types";
import { cn } from "@/lib/utils";
import { useBoardContext } from "./context";
import { DraftMarker } from "./DraftParts";

const PRIORITY_DOT: Record<Task["priority"], string> = {
  low: "bg-[var(--prio-low)]",
  medium: "bg-[var(--prio-medium)]",
  high: "bg-[var(--prio-high)]",
  urgent: "bg-[var(--prio-urgent)]",
};

export function TagChip({ name, color }: { name: string; color: string | null | undefined }) {
  return (
    <span className="inline-flex items-center gap-1 rounded-full bg-surface-2 px-1.5 text-[11px] text-ink-soft">
      {color && <span className="h-1.5 w-1.5 rounded-full" style={{ background: color }} />}
      {name}
    </span>
  );
}

function FieldChip({ def, value }: { def: FieldDef; value: FieldValue }) {
  if (def.type === "checkbox")
    return value ? (
      <span className="inline-flex items-center gap-0.5 rounded-full bg-surface-2 px-1.5 text-[11px] text-ink-soft">
        <Check size={10} /> {def.label}
      </span>
    ) : null;
  const color = def.type === "select" ? def.options.find((o) => o.value === value)?.color : null;
  return (
    <span className="inline-flex max-w-full items-center gap-1 rounded-full bg-surface-2 px-1.5 text-[11px] text-ink-soft">
      {color && <span className="h-1.5 w-1.5 shrink-0 rounded-full" style={{ background: color }} />}
      <span className="truncate">
        {def.type === "select" ? String(value) : `${def.label}: ${String(value)}`}
      </span>
    </span>
  );
}

/** "ana.garcia" -> AG: what the card shows for its assignee (TT-041). */
export const initials = (username: string) =>
  username
    .split(/[._-]+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((part) => part[0].toUpperCase())
    .join("");

/** The assignee's initials; dimmed and struck through once they can no longer see the task. */
export function AssigneeBadge({ task }: { task: Task }) {
  if (!task.assignee) return null;
  const label = `Assigned to ${task.assignee}${task.assignee_access ? "" : " (no access)"}`;
  return (
    <span
      aria-label={label}
      title={label}
      className={cn(
        "grid h-5 min-w-5 shrink-0 place-items-center rounded-full bg-accent px-1 text-[10px] font-bold text-accent-ink",
        !task.assignee_access && "bg-surface-2 text-ink-soft line-through",
      )}
    >
      {initials(task.assignee)}
    </span>
  );
}

const shortDate = (iso: string) =>
  new Date(`${iso}T00:00:00`).toLocaleDateString(undefined, { month: "short", day: "numeric" });

export function CardBody({ task, dragging, footer }: { task: Task; dragging?: boolean; footer?: ReactNode }) {
  const { fields, tagColors } = useBoardContext();
  const shown = fields.filter((f) => f.show_on_card && task.fields[f.key] !== undefined);
  const overdue = task.due_date !== null && new Date(`${task.due_date}T23:59:59`) < new Date();
  return (
    <div
      className={cn(
        "animate-pop-in rounded-chip border bg-surface text-left shadow-[0_1px_0_var(--line)] transition-shadow hover:shadow-[0_4px_12px_-6px_rgb(0_0_0/0.25)]",
        "px-[var(--card-pad-x)] py-[var(--card-pad-y)]",
        task.source === "mcp" ? "border-claude/40" : "border-line",
        dragging && "rotate-1 shadow-lg",
      )}
    >
      <div className="flex items-start gap-2">
        <span
          title={`${task.priority} priority`}
          className={cn("mt-[0.4rem] h-2 w-2 shrink-0 rounded-full", PRIORITY_DOT[task.priority])}
        />
        <p className="min-w-0 flex-1 leading-snug break-words">{task.title}</p>
        {task.source === "mcp" && (
          <span title="Created by Claude" className="mt-0.5 text-claude">
            <Sparkles size={13} aria-label="Created by Claude" />
          </span>
        )}
        <AssigneeBadge task={task} />
      </div>
      {(
        <div className="mt-1.5 flex flex-wrap items-center gap-1 pl-4">
          <span title="Task key" className="font-mono text-[11px] text-ink-soft">
            {task.key}
          </span>
          <DraftMarker prefix={`task:${task.id}:`} />
          {task.blocked && (
            <span
              title="Blocked by a task that is not done yet"
              className="inline-flex items-center gap-1 rounded-full bg-prio-urgent/15 px-1.5 text-[11px] font-semibold text-prio-urgent"
            >
              <Ban size={10} /> Blocked
            </span>
          )}
          {task.parent_key && (
            <span
              aria-label={`Subtask of ${task.parent_key}`}
              title={`Subtask of ${task.parent_key}`}
              className="inline-flex items-center gap-0.5 font-mono text-[11px] text-ink-soft"
            >
              <CornerLeftUp size={11} /> {task.parent_key}
            </span>
          )}
          {task.due_date && (
            <span
              className={cn(
                "inline-flex items-center gap-1 text-[11px]",
                overdue ? "font-semibold text-prio-urgent" : "text-ink-soft",
              )}
            >
              <CalendarDays size={11} /> {shortDate(task.due_date)}
            </span>
          )}
          {task.tags.map((tag) => (
            <TagChip key={tag} name={tag} color={tagColors[tag]} />
          ))}
          {shown.map((def) => (
            <FieldChip key={def.key} def={def} value={task.fields[def.key]} />
          ))}
          {task.pull_requests.length > 0 && (
            <span title={`${task.pull_requests.length} pull request(s)`} className="inline-flex items-center gap-0.5 text-[11px] text-ink-soft">
              <GitPullRequest size={11} /> {task.pull_requests.length}
            </span>
          )}
          {task.subtask_count > 0 && (
            <span
              aria-label={`Subtasks: ${task.subtasks_done} of ${task.subtask_count} done`}
              title={`${task.subtasks_done} of ${task.subtask_count} subtasks done`}
              className="inline-flex items-center gap-0.5 text-[11px] text-ink-soft"
            >
              <ListChecks size={11} /> {task.subtasks_done}/{task.subtask_count}
            </span>
          )}
          {task.link_count > 0 && (
            <span title={`Linked to ${task.link_count} task(s)`} className="inline-flex items-center gap-0.5 text-[11px] text-ink-soft">
              <Link2 size={11} /> {task.link_count}
            </span>
          )}
          {task.output.trim().length > 0 && (
            <span title="Has output" className="inline-flex items-center text-ink-soft">
              <FileText size={11} aria-label="Has output" />
            </span>
          )}
        </div>
      )}
      {footer}
    </div>
  );
}

/** Keeps a control inside a card from starting a drag or opening the dialog. */
const stop = (e: SyntheticEvent) => e.stopPropagation();

/** A phone's way to move a card without dragging it (TT-052): the board's columns, as in Home's To do. */
function MovePicker({ task, columns, onMove }: { task: Task; columns: Column[]; onMove: (columnId: number) => void }) {
  return (
    <select
      aria-label={`Move “${task.title}” to column`}
      value={task.column_id}
      onChange={(e) => onMove(Number(e.target.value))}
      onClick={stop}
      onPointerDown={stop}
      onMouseDown={stop}
      onTouchStart={stop}
      onKeyDown={stop}
      className="mt-1.5 ml-4 max-w-[calc(100%-1rem)] rounded-full border border-line bg-surface-2 px-2.5 py-0.5 text-ink-soft"
    >
      {columns.map((c) => {
        // The server's answer for this task (TT-056): picking such a column shows why instead of moving.
        const refused = task.refused?.[c.id];
        return (
          <option key={c.id} value={c.id} title={refused?.join("; ")}>
            {refused?.length ? `${c.name} (not allowed)` : c.name}
          </option>
        );
      })}
    </select>
  );
}

export function TaskCard({
  task,
  onOpen,
  move,
}: {
  task: Task;
  onOpen: (task: Task) => void;
  /** Phones only: the column picker under the card. */
  move?: { columns: Column[]; onMove: (columnId: number) => void };
}) {
  const { attributes, listeners, setNodeRef, transform, transition, isDragging } = useSortable({
    id: `task-${task.id}`,
    data: { type: "task", task },
  });
  return (
    <div
      ref={setNodeRef}
      style={{ transform: CSS.Transform.toString(transform), transition }}
      // No touch-none: a swipe over a card scrolls; touch drags start after a hold (TT-052).
      className={cn("cursor-grab active:cursor-grabbing", isDragging && "opacity-30")}
      onClick={() => onOpen(task)}
      {...attributes}
      {...listeners}
    >
      <CardBody task={task} footer={move && <MovePicker task={task} {...move} />} />
    </div>
  );
}
