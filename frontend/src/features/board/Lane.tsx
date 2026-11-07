import { useDroppable } from "@dnd-kit/core";
import { SortableContext, verticalListSortingStrategy } from "@dnd-kit/sortable";
import { Check, ChevronsLeft, ChevronsRight, Plus, SlidersHorizontal } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { api } from "@/lib/api";
import { useInvalidating } from "@/lib/queries";
import type { Column, Task } from "@/lib/types";
import { cn } from "@/lib/utils";
import { ColumnOptions } from "./ColumnOptions";
import { InlineText } from "./Inline";
import { TaskCard } from "./TaskCard";

export function Lane({
  column,
  total,
  siblings,
  canEdit = false,
  refused,
  collapsed = false,
  onToggle,
  onOpen,
  onMove,
  onAdd,
}: {
  /** Column whose `tasks` are already filtered. */
  column: Column;
  /** Task count before filtering. */
  total: number;
  /** Every column of the board, in order (for moving and deleting). */
  siblings: Column[];
  /** Project admins edit the column on the board (TT-014); the server checks it again. */
  canEdit?: boolean;
  /** While a card is dragged: why it may not enter this column (TT-056), as the server said. */
  refused?: string[];
  /** Folded to a narrow strip: this person's view preference (TT-013). */
  collapsed?: boolean;
  onToggle?: () => void;
  onOpen: (task: Task) => void;
  /** On a phone, each card offers a column picker to move it without dragging (TT-052). */
  onMove?: (task: Task, columnId: number) => void;
  onAdd: (columnId: number, title: string) => void;
}) {
  const [options, setOptions] = useState(false);
  const rename = useInvalidating((name: string) => api.updateColumn(column.id, { name }), ["board", "roadmap"]);
  const { setNodeRef, isOver } = useDroppable({ id: `column-${column.id}`, data: { type: "column", column, collapsed } });
  const [adding, setAdding] = useState(false);
  const [title, setTitle] = useState("");
  const overLimit = column.wip_limit !== null && total > column.wip_limit;
  const filtered = column.tasks.length !== total;
  // The toggle button is a different element in each state: keep keyboard focus on it across the switch.
  const toggleRef = useRef<HTMLButtonElement>(null);
  const toggled = useRef(false);
  useEffect(() => {
    if (toggled.current) toggleRef.current?.focus();
    toggled.current = false;
  }, [collapsed]);
  const toggle = () => {
    toggled.current = document.activeElement === toggleRef.current;
    onToggle?.();
  };
  const count = (
    <span
      data-testid="lane-count"
      data-over-limit={overLimit || undefined}
      className={cn("shrink-0 text-xs text-ink-soft", overLimit && "font-semibold text-prio-urgent")}
    >
      {filtered ? `${column.tasks.length} / ${total}` : total}
    </span>
  );
  const done = column.is_done && <Check size={14} className="shrink-0 text-ok" aria-label="Done column" />;
  const toggleButton = (
    <button
      ref={toggleRef}
      type="button"
      aria-label={`${collapsed ? "Expand" : "Collapse"} ${column.name}`}
      aria-expanded={!collapsed}
      onClick={toggle}
      className="rounded-chip p-1 text-ink-soft hover:bg-surface hover:text-ink"
    >
      {collapsed ? <ChevronsRight size={14} /> : <ChevronsLeft size={14} />}
    </button>
  );

  const notAllowed = !!refused?.length;
  const ring = notAllowed ? "ring-2 ring-prio-urgent/60" : isOver && "bg-surface-2 ring-2 ring-accent/50";

  if (collapsed)
    return (
      <section
        ref={setNodeRef}
        aria-label={column.name}
        data-collapsed="true"
        data-refused={notAllowed || undefined}
        className={cn(
          "flex max-h-full w-11 shrink-0 animate-fade-in flex-col max-md:snap-start items-center gap-2 rounded-card bg-surface-2/70 px-1 py-2 transition-colors",
          ring,
        )}
        style={column.color ? { boxShadow: `inset 0 3px 0 ${column.color}` } : undefined}
        title={
          notAllowed
            ? `Not allowed: ${refused.join("; ")}`
            : column.wip_limit !== null
              ? `${column.name} (limit ${column.wip_limit})`
              : column.name
        }
      >
        {toggleButton}
        {count}
        {done}
        <h2 className="min-h-0 truncate text-[15px] font-bold [writing-mode:vertical-rl]">{column.name}</h2>
      </section>
    );

  const submit = () => {
    const value = title.trim();
    if (value) onAdd(column.id, value);
    setTitle("");
    setAdding(false);
  };

  return (
    <section
      aria-label={column.name}
      data-refused={notAllowed || undefined}
      className={cn(
        "flex max-h-full w-[var(--lane-width)] shrink-0 flex-col rounded-card bg-surface-2/70 p-2 transition-colors max-md:w-full max-md:snap-start",
        ring,
      )}
      style={column.color ? { boxShadow: `inset 0 3px 0 ${column.color}` } : undefined}
    >
      <header className="group flex items-center gap-2 px-1.5 pt-1 pb-2">
        {toggleButton}
        <h2 className="min-w-0 truncate text-[15px] font-bold">
          {canEdit ? (
            <InlineText label={`Name of ${column.name}`} value={column.name} onSave={(name) => rename.mutateAsync(name)} />
          ) : (
            column.name
          )}
        </h2>
        {done}
        {count}
        {column.wip_limit !== null && (
          <span className={cn("-ml-1 shrink-0 text-xs text-ink-soft", overLimit && "text-prio-urgent")}>
            (limit {column.wip_limit})
          </span>
        )}
        {canEdit && (
          <button
            type="button"
            aria-label={`Column options for ${column.name}`}
            onClick={() => setOptions(true)}
            className="ml-auto rounded-chip p-1 text-ink-soft opacity-0 group-hover:opacity-100 hover:bg-surface focus-visible:opacity-100 [@media(hover:none)]:opacity-100"
          >
            <SlidersHorizontal size={14} />
          </button>
        )}
        <button
          aria-label={`Add task to ${column.name}`}
          onClick={() => setAdding(true)}
          className="ml-auto rounded-chip p-1 text-ink-soft hover:bg-surface hover:text-ink"
        >
          <Plus size={15} />
        </button>
      </header>

      {notAllowed && (
        <div className="mb-2 animate-fade-in rounded-chip border border-prio-urgent/40 bg-prio-urgent/10 px-2.5 py-1.5 text-xs text-prio-urgent">
          <p className="font-semibold">Not allowed</p>
          <ul className="list-disc pl-4">
            {refused.map((reason) => (
              <li key={reason}>{reason}</li>
            ))}
          </ul>
        </div>
      )}
      <div ref={setNodeRef} className="flex min-h-10 flex-1 flex-col gap-[var(--card-gap)] overflow-y-auto">
        <SortableContext items={column.tasks.map((t) => `task-${t.id}`)} strategy={verticalListSortingStrategy}>
          {column.tasks.map((task) => (
            <TaskCard
              key={task.id}
              task={task}
              onOpen={onOpen}
              move={onMove && { columns: siblings, onMove: (columnId) => onMove(task, columnId) }}
            />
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
      {canEdit && (
        <ColumnOptions column={column} siblings={siblings} total={total} open={options} onClose={() => setOptions(false)} />
      )}
    </section>
  );
}
