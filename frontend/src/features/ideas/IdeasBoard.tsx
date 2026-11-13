import {
  DndContext,
  DragOverlay,
  MouseSensor,
  TouchSensor,
  closestCorners,
  useDraggable,
  useDroppable,
  useSensor,
  useSensors,
  type DragEndEvent,
} from "@dnd-kit/core";
import { useRef, useState, type ReactNode, type SyntheticEvent } from "react";
import { ColumnSwitcher } from "@/features/board/ColumnSwitcher";
import { usePhone } from "@/lib/hooks";
import type { Idea, IdeaStatus } from "@/lib/types";
import { cn } from "@/lib/utils";
import { DraftMarker } from "../board/DraftParts";
import { IdeaNumber, IdeaPreview, Progress } from "./IdeaParts";
import { ORDER, STATUSES, StatusBadge } from "./status";

type Props = {
  ideas: Idea[];
  onOpen: (idea: Idea) => void;
  /** The one way to change a status (`useStatusChange`): Make tasks and the question before leaving apply. */
  onChange: (idea: Idea, status: IdeaStatus) => void;
  projectSlug: (idea: Idea) => string | undefined;
};

/**
 * Ideas as a board, one column per status (TT-058): dragging a card to another column changes its status.
 * The board's look and sensors; on a phone one column at a time with the switcher and a status picker.
 */
export function IdeasBoard({ ideas, onOpen, onChange, projectSlug }: Props) {
  const sensors = useSensors(
    useSensor(MouseSensor, { activationConstraint: { distance: 6 } }),
    useSensor(TouchSensor, { activationConstraint: { delay: 250, tolerance: 5 } }),
  );
  const phone = usePhone();
  const lanes = useRef<HTMLDivElement>(null);
  const [active, setActive] = useState<Idea | null>(null);
  const columns = ORDER.map((status) => ({
    id: status,
    name: STATUSES[status].label,
    tasks: ideas.filter((i) => i.status === status),
  }));

  const onDragEnd = ({ active: a, over }: DragEndEvent) => {
    setActive(null);
    const idea: Idea | undefined = a.data.current?.idea;
    const status = over?.data.current?.status as IdeaStatus | undefined;
    if (idea && status) onChange(idea, status);
  };

  return (
    <>
      {phone && <ColumnSwitcher columns={columns} lanes={lanes} />}
      <DndContext
        sensors={sensors}
        collisionDetection={closestCorners}
        onDragStart={(e) => setActive(e.active.data.current?.idea ?? null)}
        onDragCancel={() => setActive(null)}
        onDragEnd={onDragEnd}
      >
        <div
          ref={lanes}
          className="flex min-h-0 flex-1 items-start gap-3 overflow-x-auto pb-6 max-md:snap-x max-md:snap-mandatory max-md:scroll-px-3"
        >
          {columns.map((column) => (
            <StatusLane key={column.id} status={column.id} count={column.tasks.length}>
              {column.tasks.map((idea) => (
                <IdeaCard
                  key={idea.id}
                  idea={idea}
                  onOpen={onOpen}
                  projectSlug={projectSlug(idea)}
                  move={phone ? (status) => onChange(idea, status) : undefined}
                />
              ))}
            </StatusLane>
          ))}
        </div>
        <DragOverlay>{active && <CardBody idea={active} dragging />}</DragOverlay>
      </DndContext>
    </>
  );
}

function StatusLane({ status, count, children }: { status: IdeaStatus; count: number; children: ReactNode }) {
  const { setNodeRef, isOver } = useDroppable({ id: `status-${status}`, data: { status } });
  const { label, token, empty } = STATUSES[status];
  return (
    <section
      ref={setNodeRef}
      aria-label={label}
      className={cn(
        "flex max-h-full w-[var(--lane-width)] shrink-0 flex-col rounded-card bg-surface-2/70 p-2 transition-colors max-md:w-full max-md:snap-start",
        isOver && "bg-surface-2 ring-2 ring-accent/50",
      )}
      style={{ boxShadow: `inset 0 3px 0 var(${token})` }}
    >
      <header className="flex items-center gap-2 px-1.5 pt-1 pb-2">
        <h2 className="min-w-0 truncate text-[15px] font-bold">{label}</h2>
        <span data-testid="lane-count" className="shrink-0 text-xs text-ink-soft">
          {count}
        </span>
      </header>
      <div className="flex min-h-10 flex-1 flex-col gap-[var(--card-gap)] overflow-y-auto">
        {children}
        {count === 0 && (
          <p className="rounded-chip border border-dashed border-line px-2.5 py-3 text-center text-xs text-ink-soft">{empty}</p>
        )}
      </div>
    </section>
  );
}

/** Keeps a control inside a card from starting a drag or opening the idea. */
const stop = (e: SyntheticEvent) => e.stopPropagation();

function IdeaCard({
  idea,
  onOpen,
  projectSlug,
  move,
}: {
  idea: Idea;
  onOpen: (idea: Idea) => void;
  projectSlug?: string;
  move?: (status: IdeaStatus) => void;
}) {
  const { attributes, listeners, setNodeRef, isDragging } = useDraggable({ id: `idea-${idea.id}`, data: { idea } });
  return (
    <div
      ref={setNodeRef}
      // No touch-none: a swipe over a card scrolls; touch drags start after a hold (TT-052).
      className={cn("cursor-grab active:cursor-grabbing", isDragging && "opacity-30")}
      onClick={() => onOpen(idea)}
      {...attributes}
      role="button"
      aria-label={idea.title}
      {...listeners}
    >
      <CardBody
        idea={idea}
        footer={
          <>
            {idea.task_count > 0 && projectSlug && (
              <div onClick={stop} onPointerDown={stop} onMouseDown={stop} onTouchStart={stop} onKeyDown={stop}>
                <Progress idea={idea} projectSlug={projectSlug} />
              </div>
            )}
            {move && (
              <select
                aria-label={`Move “${idea.title}” to status`}
                value={idea.status}
                onChange={(e) => move(e.target.value as IdeaStatus)}
                onClick={stop}
                onPointerDown={stop}
                onMouseDown={stop}
                onTouchStart={stop}
                onKeyDown={stop}
                className="mt-1.5 max-w-full rounded-full border border-line bg-surface-2 px-2.5 py-0.5 text-ink-soft"
              >
                {ORDER.map((s) => (
                  <option key={s} value={s}>
                    {STATUSES[s].label}
                  </option>
                ))}
              </select>
            )}
          </>
        }
      />
    </div>
  );
}

function CardBody({ idea, dragging, footer }: { idea: Idea; dragging?: boolean; footer?: ReactNode }) {
  return (
    <div
      className={cn(
        "flex animate-pop-in flex-col gap-1.5 rounded-chip border border-line bg-surface text-left shadow-[0_1px_0_var(--line)] transition-shadow hover:shadow-[0_4px_12px_-6px_rgb(0_0_0/0.25)]",
        "px-[var(--card-pad-x)] py-[var(--card-pad-y)]",
        dragging && "rotate-1 shadow-lg",
      )}
    >
      <p className="leading-snug break-words">
        {idea.title} <IdeaNumber id={idea.id} /> <DraftMarker prefix={`idea:${idea.id}:`} />
      </p>
      <IdeaPreview text={idea.problem} lines={2} />
      <div className="flex flex-wrap items-center gap-1">
        <StatusBadge idea={idea} />
        {idea.inventor && <span className="text-[11px] text-ink-soft">by {idea.inventor}</span>}
      </div>
      {footer}
    </div>
  );
}
