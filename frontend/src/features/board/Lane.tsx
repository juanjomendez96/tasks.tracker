import { useDroppable } from "@dnd-kit/core";
import { SortableContext, verticalListSortingStrategy } from "@dnd-kit/sortable";
import { Check, Plus, SlidersHorizontal } from "lucide-react";
import { useState } from "react";
import { Link } from "react-router-dom";
import type { Column, Task } from "@/lib/types";
import { cn } from "@/lib/utils";
import { useBoardContext } from "./context";
import { TaskCard } from "./TaskCard";

export function Lane({
  column,
  total,
  boardSlug,
  onOpen,
  onAdd,
}: {
  /** Column whose `tasks` are already filtered. */
  column: Column;
  /** Task count before filtering. */
  total: number;
  boardSlug: string;
  onOpen: (task: Task) => void;
  onAdd: (columnId: number, title: string) => void;
}) {
  const { projectSlug } = useBoardContext();
  const { setNodeRef, isOver } = useDroppable({ id: `column-${column.id}`, data: { type: "column", column } });
  const [adding, setAdding] = useState(false);
  const [title, setTitle] = useState("");
  const overLimit = column.wip_limit !== null && total > column.wip_limit;
  const filtered = column.tasks.length !== total;

  const submit = () => {
    const value = title.trim();
    if (value) onAdd(column.id, value);
    setTitle("");
    setAdding(false);
  };

  return (
    <section
      className={cn(
        "flex max-h-full w-[var(--lane-width)] shrink-0 flex-col rounded-card bg-surface-2/70 p-2 transition-colors",
        isOver && "bg-surface-2 ring-2 ring-accent/50",
      )}
      style={column.color ? { boxShadow: `inset 0 3px 0 ${column.color}` } : undefined}
    >
      <header className="group flex items-center gap-2 px-1.5 pt-1 pb-2">
        <h2 className="min-w-0 truncate text-[15px] font-bold">{column.name}</h2>
        {column.is_done && <Check size={14} className="shrink-0 text-ok" aria-label="Done column" />}
        <span className={cn("shrink-0 text-xs text-ink-soft", overLimit && "font-semibold text-prio-urgent")}>
          {filtered ? `${column.tasks.length} / ${total}` : total}
          {column.wip_limit !== null && ` (limit ${column.wip_limit})`}
        </span>
        <Link
          to={`/p/${projectSlug}/settings?board=${boardSlug}#columns`}
          aria-label={`Column settings for ${column.name}`}
          className="ml-auto rounded-chip p-1 text-ink-soft opacity-0 group-hover:opacity-100 hover:bg-surface focus-visible:opacity-100"
        >
          <SlidersHorizontal size={14} />
        </Link>
        <button
          aria-label={`Add task to ${column.name}`}
          onClick={() => setAdding(true)}
          className="rounded-chip p-1 text-ink-soft hover:bg-surface hover:text-ink"
        >
          <Plus size={15} />
        </button>
      </header>

      <div ref={setNodeRef} className="flex min-h-10 flex-1 flex-col gap-[var(--card-gap)] overflow-y-auto">
        <SortableContext items={column.tasks.map((t) => `task-${t.id}`)} strategy={verticalListSortingStrategy}>
          {column.tasks.map((task) => (
            <TaskCard key={task.id} task={task} onOpen={onOpen} />
          ))}
        </SortableContext>
        {adding && (
          <input
            autoFocus
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            onBlur={submit}
            onKeyDown={(e) => {
              if (e.key === "Enter") submit();
              if (e.key === "Escape") {
                setTitle("");
                setAdding(false);
              }
            }}
            placeholder="Task title, then Enter"
            className="rounded-chip border border-accent bg-surface px-2.5 py-2 outline-none"
          />
        )}
      </div>
    </section>
  );
}
