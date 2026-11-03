import { GripHorizontal, Palette, Trash2 } from "lucide-react";
import { memo, useLayoutEffect, useRef, useState } from "react";
import { api } from "@/lib/api";
import type { NoteGroup } from "@/lib/types";
import { cn } from "@/lib/utils";
import { InlineText } from "@/features/board/Inline";
import { useCanvasContext } from "./actions";
import { colorOf } from "./palette";
import { Swatches } from "./Swatches";

/** A labelled area. Its header moves it, and the notes in it move along. */
export const GroupArea = memo(function GroupArea({ group }: { group: NoteGroup }) {
  const { actions, canWrite } = useCanvasContext();
  const ref = useRef<HTMLElement>(null);
  const [palette, setPalette] = useState(false);
  const color = colorOf(group.color);

  useLayoutEffect(() => {
    if (ref.current) ref.current.style.transform = "";
  }, [group.x, group.y]);
  const glide = !actions.isOwnMove("group", group.id);

  return (
    <section
      ref={ref}
      role="group"
      aria-label={`Group ${group.title || "without a title"}`}
      data-group-box-id={group.id}
      style={{ left: group.x, top: group.y, width: group.width, height: group.height }}
      className={cn(
        "pointer-events-none absolute rounded-card border-2 border-dashed border-ink/20",
        glide && "glide",
        "data-[dragging]:z-20",
      )}
    >
      <div className={cn("absolute inset-0 rounded-card opacity-40", color.bg)} />
      <header
        className={cn(
          "pointer-events-auto relative flex items-center gap-1.5 rounded-t-card px-2 py-1",
          canWrite && "cursor-grab",
        )}
        onPointerDown={(e) => {
          if ((e.target as HTMLElement).closest("button, input")) return;
          if (canWrite) actions.moveStart(e, "group", group.id);
        }}
      >
        {canWrite && <GripHorizontal size={14} className="shrink-0 text-ink-soft" aria-hidden />}
        <div className="w-max max-w-[70%] min-w-0 text-sm font-semibold whitespace-nowrap">
          {canWrite ? (
            <InlineText
              label="Group title"
              value={group.title}
              placeholder="Group title"
              onSave={(title) => api.patchGroup(group.id, { title }).then(() => actions.reload())}
            />
          ) : (
            <span>{group.title}</span>
          )}
        </div>
        <div className="flex-1 self-stretch" />
        {canWrite && (
          <div className="flex items-center gap-1">
            {palette && (
              <Swatches
                value={group.color}
                onPick={(c) => {
                  setPalette(false);
                  if (c !== group.color) actions.saveGroup(group.id, { color: c });
                }}
              />
            )}
            <button
              type="button"
              aria-label="Group colour"
              title="Group colour"
              onClick={() => setPalette((p) => !p)}
              className="grid h-6 w-6 place-items-center rounded text-ink-soft hover:bg-surface hover:text-ink"
            >
              <Palette size={14} />
            </button>
            <button
              type="button"
              aria-label="Delete group"
              title="Delete group"
              onClick={() => actions.askDeleteGroup(group)}
              className="grid h-6 w-6 place-items-center rounded text-ink-soft hover:bg-surface hover:text-ink"
            >
              <Trash2 size={14} />
            </button>
          </div>
        )}
      </header>
      {canWrite && (
        <button
          type="button"
          aria-label="Resize group"
          title="Resize"
          onPointerDown={(e) => actions.resizeStart(e, "group", group.id)}
          className="pointer-events-auto absolute right-0 bottom-0 h-4 w-4 cursor-nwse-resize rounded-tl border-t-2 border-l-2 border-ink/30"
        />
      )}
    </section>
  );
});
