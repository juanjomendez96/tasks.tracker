import { Lightbulb, ListTodo, MessageSquare, Palette, Sparkles, Trash2, User } from "lucide-react";
import { memo, useLayoutEffect, useRef, useState } from "react";
import { Link } from "react-router-dom";
import type { Note } from "@/lib/types";
import { cn } from "@/lib/utils";
import { useCanvasContext } from "./actions";
import { NoteMarkdown } from "./NoteMarkdown";
import { colorOf } from "./palette";
import { Swatches } from "./Swatches";

const tool =
  "grid h-6 w-6 place-items-center rounded text-ink-soft hover:bg-surface-2 hover:text-ink focus-visible:bg-surface-2";

/** One sticky note, placed on the canvas at its x and y. */
export const NoteCard = memo(function NoteCard({
  note,
  editing,
  selected,
}: {
  note: Note;
  editing: boolean;
  selected: boolean;
}) {
  const { actions, canWrite, slug } = useCanvasContext();
  const ref = useRef<HTMLElement>(null);
  const [palette, setPalette] = useState(false);
  // The toolbar and resize handle exist only while they can be used: with 300 notes, mounting
  // them all costs as much as drawing the notes themselves.
  const [hovered, setHovered] = useState(false);
  const [focused, setFocused] = useState(false);
  const tools = hovered || focused || selected || palette;
  const color = colorOf(note.color);

  // A drag moves the element with a transform; once the new x and y arrive, the transform goes.
  useLayoutEffect(() => {
    if (ref.current) ref.current.style.transform = "";
  }, [note.x, note.y]);

  const glide = !actions.isOwnMove("note", note.id); // read while rendering: a remote move glides

  return (
    <article
      ref={ref}
      data-note-id={note.id}
      data-group-id={note.group_id ?? undefined}
      data-selected={selected || undefined}
      style={{ left: note.x, top: note.y, width: note.width, height: note.height }}
      tabIndex={0}
      aria-label={`Note: ${note.text.slice(0, 60)}`}
      onPointerEnter={() => setHovered(true)}
      onPointerLeave={() => setHovered(false)}
      onFocus={() => setFocused(true)}
      onBlur={(e) => !e.currentTarget.contains(e.relatedTarget) && setFocused(false)}
      className={cn(
        "group absolute flex flex-col rounded-chip border border-ink/10 p-2 text-ink shadow-sm outline-none focus-visible:ring-2 focus-visible:ring-accent",
        color.bg,
        glide && "glide",
        canWrite && !editing && "cursor-grab",
        "hover:z-10 data-[selected]:z-10 data-[selected]:ring-2 data-[selected]:ring-accent",
        "data-[dragging]:z-20 data-[dragging]:cursor-grabbing data-[dragging]:shadow-lg",
      )}
      onPointerDown={(e) => {
        if ((e.target as HTMLElement).closest("a, button, textarea, [data-no-drag]")) return;
        actions.select(note.id);
        if (canWrite && !editing) actions.moveStart(e, "note", note.id);
      }}
    >
      <div
        data-no-drag={editing || undefined}
        className="min-h-0 flex-1 overflow-hidden"
        onClick={() => canWrite && !editing && !actions.justDragged() && actions.edit(note.id)}
      >
        {editing ? (
          <NoteEditor note={note} />
        ) : (
          <NoteMarkdown text={note.text} />
        )}
      </div>

      <footer className="mt-1 flex items-center gap-1.5 text-[11px] text-ink-soft">
        <span className="inline-flex min-w-0 items-center gap-1" title="Who made this note">
          <User size={10} className="shrink-0" />
          <span className="truncate">{note.author_name ?? "Unknown"}</span>
          {note.author === "claude" && <span aria-hidden>·</span>}
          {note.author === "claude" && (
            <span className="inline-flex shrink-0 items-center gap-1 rounded-full bg-claude-soft px-1.5 py-px font-semibold text-claude">
              <Sparkles size={10} /> Claude
            </span>
          )}
        </span>
        {note.comment_count > 0 && (
          <button
            type="button"
            aria-label={`${note.comment_count} comments`}
            onClick={() => actions.openThread(note.id)}
            className="inline-flex items-center gap-0.5 hover:text-ink"
          >
            <MessageSquare size={10} /> {note.comment_count}
          </button>
        )}
        <span className="ml-auto flex min-w-0 items-center gap-1.5">
          {note.became_idea_id && (
            <Link to={`/p/${slug}/ideas?idea=${note.became_idea_id}`} className="truncate font-semibold text-ink underline">
              Idea #{note.became_idea_id}
            </Link>
          )}
          {note.became_task_id && note.became_task_key && (
            <Link
              to={`/p/${slug}/b/${note.became_task_board}?task=${note.became_task_id}`}
              className="truncate font-semibold text-ink underline"
            >
              {note.became_task_key}
            </Link>
          )}
        </span>
      </footer>

      {tools && (
        <div
          data-no-drag
          className="absolute right-0 -top-8 flex items-center gap-0.5 rounded-chip border border-line bg-surface px-1 py-0.5 shadow-sm"
        >
          {canWrite && (
            <>
              <button type="button" aria-label="Colour" title="Colour" className={tool} onClick={() => setPalette((p) => !p)}>
                <Palette size={14} />
              </button>
              <button type="button" aria-label="Make idea" title="Make idea" className={tool} onClick={() => actions.makeIdea(note)}>
                <Lightbulb size={14} />
              </button>
              <button type="button" aria-label="Make task" title="Make task" className={tool} onClick={() => actions.makeTask(note)}>
                <ListTodo size={14} />
              </button>
            </>
          )}
          <button type="button" aria-label="Comments" title="Comments" className={tool} onClick={() => actions.openThread(note.id)}>
            <MessageSquare size={14} />
          </button>
          {canWrite && (
            <button type="button" aria-label="Delete note" title="Delete note" className={tool} onClick={() => actions.askDelete(note)}>
              <Trash2 size={14} />
            </button>
          )}
          {palette && canWrite && (
            <div className="absolute top-full right-0 mt-1 flex gap-1 rounded-chip border border-line bg-surface p-1.5 shadow-md">
              <Swatches
                value={note.color}
                onPick={(c) => {
                  setPalette(false);
                  if (c !== note.color) actions.saveNote(note.id, { color: c });
                }}
              />
            </div>
          )}
        </div>
      )}

      {canWrite && tools && (
        <button
          type="button"
          data-no-drag
          aria-label="Resize note"
          title="Resize"
          onPointerDown={(e) => actions.resizeStart(e, "note", note.id)}
          className="absolute right-0 bottom-0 h-3.5 w-3.5 cursor-nwse-resize rounded-tl border-t border-l border-ink/30"
        />
      )}
    </article>
  );
});

/** The text box of a note being edited: Ctrl or Cmd + Enter or leaving it saves, Escape cancels. */
function NoteEditor({ note }: { note: Note }) {
  const { actions } = useCanvasContext();
  const [draft, setDraft] = useState(note.text);
  const cancelled = useRef(false);
  const finish = () => {
    actions.edit(null);
    const next = draft.trim();
    if (!cancelled.current && next && next !== note.text) actions.saveNote(note.id, { text: next });
  };
  return (
    <div className="flex h-full flex-col">
      <textarea
        autoFocus
        aria-label="Note text"
        maxLength={500}
        value={draft}
        onChange={(e) => setDraft(e.target.value)}
        onFocus={(e) => note.text === "New note" && e.currentTarget.select()}
        onBlur={finish}
        onKeyDown={(e) => {
          if (e.key === "Enter" && (e.metaKey || e.ctrlKey)) e.currentTarget.blur();
          if (e.key === "Escape") {
            cancelled.current = true;
            e.currentTarget.blur();
          }
        }}
        className="min-h-0 w-full flex-1 resize-none rounded bg-surface/60 p-1 text-[13px] leading-snug outline-none ring-1 ring-accent"
      />
      <span className="self-end text-[10px] text-ink-soft">{draft.length}/500</span>
    </div>
  );
}
