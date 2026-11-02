import { CalendarDays, Check, FileText, GitPullRequest, Link2, Plus } from "lucide-react";
import { useState } from "react";
import { Button } from "@/components/ui/button";
import { api } from "@/lib/api";
import { PRIORITIES } from "@/lib/filters";
import { sentenceCase } from "@/lib/links";
import { useInvalidating, useSubtasks } from "@/lib/queries";
import type { Priority, Subtask, Task, TaskRef } from "@/lib/types";
import { cn } from "@/lib/utils";
import { TagChip } from "./TaskCard";

const input = "w-full rounded-chip border border-line bg-bg/40 px-2.5 py-1.5 outline-none focus:border-accent";
const dayLabel = (iso: string) =>
  new Date(`${iso}T00:00:00`).toLocaleDateString(undefined, { month: "short", day: "numeric" });

/** One subtask: the same facts a card shows, in a row. */
function SubtaskRow({
  s,
  tagColors,
  onOpen,
}: {
  s: Subtask;
  tagColors: Record<string, string | null>;
  onOpen: (other: TaskRef) => void;
}) {
  const overdue = s.due_date !== null && !s.is_done && new Date(`${s.due_date}T23:59:59`) < new Date();
  return (
    <li>
      <button
        type="button"
        onClick={() => onOpen(s)}
        className="flex w-full flex-col gap-1 rounded-chip border border-line bg-surface px-3 py-2 text-left hover:bg-surface-2"
      >
        <span className="flex w-full items-center gap-2.5">
          <span
            className={cn(
              "grid h-4 w-4 shrink-0 place-items-center rounded-full border",
              s.is_done ? "border-ok bg-ok text-white" : "border-line",
            )}
          >
            {s.is_done && <Check size={10} aria-label="Done" />}
          </span>
          <span
            role="img"
            aria-label={`${sentenceCase(s.priority)} priority`}
            className="h-2 w-2 shrink-0 rounded-full"
            style={{ background: `var(--prio-${s.priority})` }}
          />
          <span className="shrink-0 font-mono text-[11px] text-ink-soft">{s.key}</span>
          <span className={cn("min-w-0 flex-1 truncate", s.is_done && "text-ink-soft line-through")}>{s.title}</span>
          <span className="shrink-0 rounded-full bg-surface-2 px-2 py-px text-[11px] text-ink-soft">{s.column_name}</span>
        </span>
        {(s.due_date || s.tags.length > 0 || s.pull_requests.length > 0 || s.link_count > 0 || s.output.trim()) && (
          <span className="flex flex-wrap items-center gap-1.5 pl-[1.65rem]">
            {s.due_date && (
              <span className={cn("inline-flex items-center gap-1 text-[11px]", overdue ? "font-semibold text-prio-urgent" : "text-ink-soft")}>
                <CalendarDays size={11} /> {dayLabel(s.due_date)}
              </span>
            )}
            {s.tags.map((t) => (
              <TagChip key={t} name={t} color={tagColors[t]} />
            ))}
            {s.pull_requests.length > 0 && (
              <span
                aria-label={`${s.pull_requests.length} pull request${s.pull_requests.length > 1 ? "s" : ""}`}
                className="inline-flex items-center gap-0.5 text-[11px] text-ink-soft"
              >
                <GitPullRequest size={11} /> {s.pull_requests.length}
              </span>
            )}
            {s.link_count > 0 && (
              <span aria-label={`${s.link_count} linked`} className="inline-flex items-center gap-0.5 text-[11px] text-ink-soft">
                <Link2 size={11} /> {s.link_count}
              </span>
            )}
            {s.output.trim() && <FileText size={11} aria-label="Has output" className="text-ink-soft" />}
          </span>
        )}
      </button>
    </li>
  );
}

/** The subtasks of a task and a small form to add one (it lands on the same board). */
export function TaskSubtasks({
  task,
  boardId,
  tagColors,
  onOpen,
}: {
  task: Task;
  boardId: number;
  tagColors: Record<string, string | null>;
  onOpen: (other: TaskRef) => void;
}) {
  const { data: subtasks = [] } = useSubtasks(task.id);
  const [adding, setAdding] = useState(false);
  const [title, setTitle] = useState("");
  const [priority, setPriority] = useState<Priority>("medium");
  const [due, setDue] = useState("");
  const [tags, setTags] = useState("");
  const [description, setDescription] = useState("");
  const add = useInvalidating(
    () =>
      api.createTask({
        project_id: task.project_id,
        board_id: boardId,
        parent_id: task.id,
        title: title.trim(),
        description,
        priority,
        ...(due ? { due_date: due } : {}),
        tags: tags.split(",").map((t) => t.trim()).filter(Boolean),
      }),
    ["board", "subtasks"],
  );
  const close = () => {
    setAdding(false);
    setTitle("");
    setPriority("medium");
    setDue("");
    setTags("");
    setDescription("");
  };

  return (
    <div role="region" aria-label="Subtasks" className="flex flex-col gap-2">
      {subtasks.length > 0 && (
        <ul className="flex flex-col gap-1.5">
          {subtasks.map((s) => (
            <SubtaskRow key={s.id} s={s} tagColors={tagColors} onOpen={onOpen} />
          ))}
        </ul>
      )}
      {adding ? (
        <form
          className="flex flex-col gap-2 rounded-card border border-line bg-surface-2/40 p-3"
          onSubmit={(e) => {
            e.preventDefault();
            if (title.trim()) add.mutate(undefined, { onSuccess: close });
          }}
        >
          <input
            autoFocus
            aria-label="New subtask title"
            value={title}
            placeholder="What is the subtask?"
            onChange={(e) => setTitle(e.target.value)}
            className={input}
          />
          <div className="grid grid-cols-3 gap-2 max-sm:grid-cols-1">
            <label className="flex flex-col gap-1 text-xs text-ink-soft">
              Priority
              <select aria-label="Subtask priority" value={priority} onChange={(e) => setPriority(e.target.value as Priority)} className={input}>
                {PRIORITIES.map((p) => (
                  <option key={p} value={p}>
                    {sentenceCase(p)}
                  </option>
                ))}
              </select>
            </label>
            <label className="flex flex-col gap-1 text-xs text-ink-soft">
              Due date
              <input aria-label="Subtask due date" type="date" value={due} onChange={(e) => setDue(e.target.value)} className={input} />
            </label>
            <label className="flex flex-col gap-1 text-xs text-ink-soft">
              Tags (comma separated)
              <input aria-label="Subtask tags" value={tags} onChange={(e) => setTags(e.target.value)} className={input} />
            </label>
          </div>
          <textarea
            aria-label="Subtask description"
            rows={3}
            value={description}
            placeholder="Description (markdown, optional)"
            onChange={(e) => setDescription(e.target.value)}
            className={`${input} resize-y font-mono text-[13px]`}
          />
          {add.error && <p className="text-prio-urgent">{add.error.message}</p>}
          <div className="flex gap-2">
            <Button type="submit" size="sm" disabled={!title.trim() || add.isPending}>
              Add subtask
            </Button>
            <Button type="button" size="sm" variant="ghost" onClick={close}>
              Cancel
            </Button>
          </div>
        </form>
      ) : (
        <div>
          <Button type="button" variant="ghost" size="sm" onClick={() => setAdding(true)}>
            <Plus size={13} /> New subtask
          </Button>
        </div>
      )}
    </div>
  );
}
