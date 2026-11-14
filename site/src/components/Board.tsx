import {
  DndContext,
  DragOverlay,
  MouseSensor,
  TouchSensor,
  useDraggable,
  useDroppable,
  useSensor,
  useSensors,
  type DragEndEvent,
  type DragStartEvent,
} from "@dnd-kit/core";
import { useEffect, useRef, useState } from "react";
import { type Action, type Board as BoardState, type Card, COLUMNS, type ColumnId, columnOf } from "../board";

type Props = {
  board: BoardState;
  onAction: (a: Action) => void;
  onOpen: (id: string) => void;
};

const PRIORITY = { low: "Low", medium: "Medium", high: "High" } as const;

function CardFace({ card, column, onAction, onOpen, ghost = false }: {
  card: Card;
  column: ColumnId;
  onAction?: Props["onAction"];
  onOpen?: Props["onOpen"];
  ghost?: boolean;
}) {
  const done = card.subtasks.filter((s) => s.done).length;
  return (
    <>
      <div className="card-top">
        <span className="key">{card.id}</span>
        <span className="prio" data-p={card.priority}>
          {PRIORITY[card.priority]}
        </span>
      </div>
      {ghost ? (
        <p className="card-title">{card.title}</p>
      ) : (
        <button type="button" className="card-title" onClick={() => onOpen?.(card.id)}>
          {card.title}
        </button>
      )}
      <p className="card-meta">
        {card.subtasks.length > 0 && <span>{done}/{card.subtasks.length} subtasks</span>}
        {card.comments.length > 0 && <span>{card.comments.length} {card.comments.length === 1 ? "comment" : "comments"}</span>}
        {card.output && <span className="has-output">Output</span>}
      </p>
      {!ghost && (
        <label className="move-wrap">
          <span aria-hidden="true">Move to…</span>
          <select
            className="move"
            aria-label={`Move “${card.title}” to column`}
            value={column}
            onChange={(e) => onAction?.({ type: "move", id: card.id, column: e.target.value as ColumnId })}
          >
            {COLUMNS.map((c) => (
              <option key={c.id} value={c.id}>
                {c.name}
              </option>
            ))}
          </select>
        </label>
      )}
    </>
  );
}

function DraggableCard(props: { card: Card; column: ColumnId; onAction: Props["onAction"]; onOpen: Props["onOpen"] }) {
  const { setNodeRef, listeners, isDragging } = useDraggable({ id: props.card.id });
  return (
    <article ref={setNodeRef} className="card" data-card={props.card.id} data-dragging={isDragging || undefined} {...listeners}>
      <CardFace {...props} />
    </article>
  );
}

function Lane({ id, name, children, count }: { id: ColumnId; name: string; children: React.ReactNode; count: number }) {
  const { setNodeRef, isOver } = useDroppable({ id });
  return (
    <div ref={setNodeRef} className="lane" role="group" aria-label={name} data-over={isOver || undefined} data-column={id}>
      <h3>
        {name} <span className="count">{count}</span>
      </h3>
      <div className="lane-cards">{children}</div>
    </div>
  );
}

/** The mini board. Mouse and touch drag with dnd-kit; every card also has a "Move to" select (the keyboard path). */
export function BoardView({ board, onAction, onOpen }: Props) {
  const [dragging, setDragging] = useState<string | null>(null);
  // A card moved with its select is re-mounted in the new lane: put the keyboard focus back on it.
  const refocus = useRef<string | null>(null);
  useEffect(() => {
    if (!refocus.current) return;
    document.querySelector<HTMLSelectElement>(`[data-card="${refocus.current}"] select`)?.focus();
    refocus.current = null;
  }, [board]);
  const act: Props["onAction"] = (a) => {
    if (a.type === "move") refocus.current = a.id;
    onAction(a);
  };
  const sensors = useSensors(
    useSensor(MouseSensor, { activationConstraint: { distance: 6 } }),
    useSensor(TouchSensor, { activationConstraint: { delay: 250, tolerance: 8 } }),
  );

  const end = (e: DragEndEvent) => {
    setDragging(null);
    const id = String(e.active.id);
    const to = e.over?.id as ColumnId | undefined;
    if (to && columnOf(board, id) !== to) onAction({ type: "move", id, column: to });
  };

  return (
    <DndContext
      sensors={sensors}
      onDragStart={(e: DragStartEvent) => setDragging(String(e.active.id))}
      onDragEnd={end}
      onDragCancel={() => setDragging(null)}
      // The notice under the board says what happened; dnd-kit's own announcements would repeat it.
      accessibility={{
        announcements: {
          onDragStart: () => undefined,
          onDragOver: () => undefined,
          onDragEnd: () => undefined,
          onDragCancel: () => undefined,
        },
      }}
    >
      <div className="lanes">
        {COLUMNS.map((c) => (
          <Lane key={c.id} id={c.id} name={c.name} count={board.order[c.id].length}>
            {board.order[c.id].map((id) => (
              <DraggableCard key={id} card={board.cards[id]} column={c.id} onAction={act} onOpen={onOpen} />
            ))}
          </Lane>
        ))}
      </div>
      <DragOverlay>
        {dragging ? (
          <article className="card card-ghost">
            <CardFace card={board.cards[dragging]} column={columnOf(board, dragging)!} ghost />
          </article>
        ) : null}
      </DragOverlay>
    </DndContext>
  );
}
