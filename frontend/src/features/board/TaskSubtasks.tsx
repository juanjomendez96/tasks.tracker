import { Check, Plus } from "lucide-react";
import { useState } from "react";
import { Button } from "@/components/ui/button";
import { api } from "@/lib/api";
import { useInvalidating, useSubtasks } from "@/lib/queries";
import type { Task, TaskRef } from "@/lib/types";
import { cn } from "@/lib/utils";

/** The subtasks of a task, with a one-line box to add another (it lands on the same board). */
export function TaskSubtasks({
  task,
  boardId,
  onOpen,
}: {
  task: Task;
  boardId: number;
  onOpen: (other: TaskRef) => void;
}) {
  const { data: subtasks = [] } = useSubtasks(task.id);
  const [adding, setAdding] = useState(false);
  const [title, setTitle] = useState("");
  const add = useInvalidating(
    (name: string) =>
      api.createTask({ project_id: task.project_id, board_id: boardId, title: name, parent_id: task.id }),
    ["board", "subtasks"],
  );
  const submit = () => {
    const name = title.trim();
    if (!name) return setAdding(false);
    add.mutate(name, {
      onSuccess: () => {
        setTitle("");
        setAdding(false);
      },
    });
  };

  return (
    <div role="region" aria-label="Subtasks" className="flex flex-col gap-2">
      {subtasks.length > 0 && (
        <ul className="flex flex-col gap-1.5">
          {subtasks.map((s) => (
            <li key={s.id}>
              <button
                type="button"
                onClick={() => onOpen(s)}
                className="flex w-full items-center gap-2.5 rounded-chip border border-line bg-surface px-3 py-1.5 text-left hover:bg-surface-2"
              >
                <span
                  className={cn(
                    "grid h-4 w-4 shrink-0 place-items-center rounded-full border",
                    s.is_done ? "border-ok bg-ok text-white" : "border-line",
                  )}
                >
                  {s.is_done && <Check size={10} aria-label="Done" />}
                </span>
                <span className="shrink-0 font-mono text-[11px] text-ink-soft">{s.key}</span>
                <span className={cn("min-w-0 flex-1 truncate", s.is_done && "text-ink-soft line-through")}>
                  {s.title}
                </span>
                <span className="shrink-0 rounded-full bg-surface-2 px-2 py-px text-[11px] text-ink-soft">
                  {s.column_name}
                </span>
              </button>
            </li>
          ))}
        </ul>
      )}
      {adding ? (
        <input
          autoFocus
          aria-label="New subtask title"
          value={title}
          placeholder="What is the subtask?"
          onChange={(e) => setTitle(e.target.value)}
          onBlur={submit}
          onKeyDown={(e) => {
            if (e.key === "Enter") e.currentTarget.blur();
            if (e.key === "Escape") {
              setTitle("");
              setAdding(false);
            }
          }}
          className="w-full rounded-chip border border-accent bg-bg/40 px-3 py-1.5 outline-none"
        />
      ) : (
        <div>
          <Button type="button" variant="ghost" size="sm" onClick={() => setAdding(true)}>
            <Plus size={13} /> Add subtask
          </Button>
        </div>
      )}
      {add.error && <p className="text-prio-urgent">{add.error.message}</p>}
    </div>
  );
}
