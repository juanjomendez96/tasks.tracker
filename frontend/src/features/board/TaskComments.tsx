import { AtSign, Sparkles, Trash2, User } from "lucide-react";
import { type KeyboardEvent, useEffect, useId, useLayoutEffect, useRef, useState } from "react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { api } from "@/lib/api";
import { useInvalidating, useMentionable, useTaskComments } from "@/lib/queries";
import type { Candidate, Comment, ImageOwner } from "@/lib/types";
import { cn } from "@/lib/utils";
import { DRAFT_BUTTON, DRAFT_QUIET, DraftNotes } from "./DraftParts";
import { AddImageButton, ImageStatus, useImageInsert } from "./Images";
import { MarkdownBlock } from "./MarkdownBlock";
import { useDraftText } from "./useDraft";

const formatMoment = (iso: string) =>
  new Date(iso).toLocaleString(undefined, { month: "short", day: "numeric", hour: "numeric", minute: "2-digit" });

// The `@name` being typed just before the caret (TT-059), as the server would find it.
const TYPING = /(?<![\w@.])@([A-Za-z0-9._-]{0,40})$/;
const MAX_OFFERED = 6;

/**
 * `@` in the comment box (TT-059): while an `@name` is being typed before the caret, the people whose
 * username or name match it, picked with the arrow keys and Enter (or Tab, or a click).
 */
function useMentionPicker(people: Candidate[] | undefined, draft: string, setDraft: (v: string) => void) {
  const box = useRef<HTMLTextAreaElement>(null);
  const [caret, setCaret] = useState(0);
  const [active, setActive] = useState(0);
  const [dismissed, setDismissed] = useState<number | null>(null); // Escape, at this caret
  const typing = people ? TYPING.exec(draft.slice(0, caret)) : null;
  const query = typing?.[1].toLowerCase() ?? "";
  const offered =
    typing && dismissed !== caret
      ? (people ?? [])
          .filter((p) => p.username.includes(query) || p.display_name.toLowerCase().includes(query))
          .slice(0, MAX_OFFERED)
      : [];
  const open = offered.length > 0;
  const current = Math.min(active, offered.length - 1);

  const pick = (p: Candidate) => {
    const start = caret - (typing?.[0].length ?? 0);
    const insert = `@${p.username} `;
    setDraft(draft.slice(0, start) + insert + draft.slice(caret));
    const at = start + insert.length;
    setCaret(at);
    placed.current = at;
  };
  // After a pick, the caret goes after the inserted name once React has rendered the new text.
  const placed = useRef<number | null>(null);
  useLayoutEffect(() => {
    if (placed.current === null) return;
    box.current?.setSelectionRange(placed.current, placed.current);
    placed.current = null;
  });
  /** After typing (`edited`) or moving the caret; a selection event that moves nothing changes nothing. */
  const follow = (e: { currentTarget: HTMLTextAreaElement }, edited = false) => {
    const at = e.currentTarget.selectionStart;
    if (!edited && at === caret) return;
    setCaret(at);
    setActive(0);
    setDismissed(null);
  };
  /** True when the key was the picker's. */
  const onKey = (e: KeyboardEvent<HTMLTextAreaElement>) => {
    if (!open) return false;
    if (e.key === "ArrowDown" || e.key === "ArrowUp") {
      const step = e.key === "ArrowDown" ? 1 : -1;
      setActive((current + step + offered.length) % offered.length);
    } else if ((e.key === "Enter" && !e.metaKey && !e.ctrlKey) || e.key === "Tab") {
      pick(offered[current]);
    } else return false;
    e.preventDefault();
    return true;
  };
  // Escape closes the picker, not the dialog: the dialog hears Escape on the document while capturing,
  // so the picker takes it first, on the window.
  useEffect(() => {
    if (!open) return;
    const onEscape = (e: globalThis.KeyboardEvent) => {
      if (e.key !== "Escape" || document.activeElement !== box.current) return;
      e.stopPropagation();
      e.preventDefault();
      setDismissed(caret);
    };
    window.addEventListener("keydown", onEscape, true);
    return () => window.removeEventListener("keydown", onEscape, true);
  }, [open, caret]);
  return { box, open, offered, current, pick, follow, onKey, setActive };
}

/** A comment thread, oldest first, with a box to add one. Used for tasks and for canvas notes. With
 * `people` (a task's, TT-059), `@` in the box offers them and their mentions show as chips. */
export function CommentThread({
  comments,
  onAdd,
  onDelete,
  people,
  images,
  canComment = true,
  canDelete = true,
  pending = false,
  error = null,
  draftKey,
}: {
  comments: Comment[];
  onAdd: (body: string) => Promise<unknown>;
  onDelete: (id: number) => void;
  people?: Candidate[];
  /** Where images pasted, dropped or picked in the box go (a task's, TT-071; notes have none). */
  images?: ImageOwner;
  canComment?: boolean;
  canDelete?: boolean;
  pending?: boolean;
  error?: Error | null;
  /** Keep the comment being written as a draft under this key (tasks, TT-072). */
  draftKey?: string;
}) {
  const { text: draft, setText: setDraft, field, discard } = useDraftText(draftKey);
  const picker = useMentionPicker(people, draft, setDraft);
  const image = useImageInsert(images, picker.box, setDraft);
  const listId = useId();
  const mentions = people?.map((p) => p.username);
  const latest = useRef(draft);
  latest.current = draft;
  const submit = () => {
    const body = draft.trim();
    if (body) onAdd(body)
        .then(() => {
          // Only what was sent goes: text typed while the request was in flight stays as the draft.
          const now = latest.current;
          if (now.trim() === body) setDraft("");
          else if (now.startsWith(draft)) setDraft(now.slice(draft.length).trimStart());
        })
        .catch(() => {}); // the error shows under the box
  };

  return (
    <div role="region" aria-label="Comments" className="flex flex-col gap-3">
      {comments.length > 0 && (
        <ol className="flex flex-col gap-2">
          {comments.map((c) => (
            <li key={c.id} className="group rounded-card border border-line bg-surface px-3 py-2">
              <div className="mb-1 flex items-center gap-2 text-xs text-ink-soft">
                {c.author === "claude" ? (
                  <Badge tone="claude" icon={<Sparkles size={12} />}>
                    Claude
                  </Badge>
                ) : (
                  <Badge icon={<User size={12} />}>You</Badge>
                )}
                <span>{formatMoment(c.created_at)}</span>
                {canDelete && (
                  <button
                    type="button"
                    aria-label="Delete comment"
                    title="Delete comment"
                    onClick={() => onDelete(c.id)}
                    className="ml-auto rounded p-1 opacity-0 group-hover:opacity-100 hover:bg-surface-2 hover:text-ink focus:opacity-100"
                  >
                    <Trash2 size={13} />
                  </button>
                )}
              </div>
              <MarkdownBlock text={c.body} empty="" mentions={mentions} />
            </li>
          ))}
        </ol>
      )}
      {canComment && (
        <div className="flex flex-col gap-2">
          <div className="relative">
            <textarea
              ref={picker.box}
              aria-label="Write a comment"
              rows={3}
              value={draft}
              placeholder={people ? "Write a comment (markdown, @ to mention)…" : "Write a comment (markdown)…"}
              role={people ? "combobox" : undefined}
              aria-autocomplete={people ? "list" : undefined}
              aria-expanded={people ? picker.open : undefined}
              aria-controls={picker.open ? listId : undefined}
              aria-activedescendant={picker.open ? `${listId}-${picker.current}` : undefined}
              onChange={(e) => {
                setDraft(e.target.value);
                picker.follow(e, true);
              }}
              onSelect={(e) => picker.follow(e)}
              onPaste={image.onPaste}
              onDragOver={image.onDragOver}
              onDrop={image.onDrop}
              onKeyDown={(e) => {
                if (picker.onKey(e)) return;
                if (e.key === "Enter" && (e.metaKey || e.ctrlKey)) submit();
              }}
              className={cn(
                "w-full resize-y rounded-chip border border-line bg-bg/40 px-3 py-2 outline-none focus:border-accent",
                field.has && "draft-field",
              )}
            />
            {picker.open && (
              <ul
                id={listId}
                role="listbox"
                aria-label="Mention someone"
                className="animate-fade-in absolute top-full left-0 z-10 mt-1 w-64 max-w-full rounded-card border border-line bg-surface p-1 text-sm shadow-lg"
              >
                {picker.offered.map((p, i) => (
                  <li
                    key={p.id}
                    id={`${listId}-${i}`}
                    role="option"
                    aria-selected={i === picker.current}
                    onMouseDown={(e) => e.preventDefault()} // keep the focus in the box
                    onMouseEnter={() => picker.setActive(i)}
                    onClick={() => picker.pick(p)}
                    className="flex cursor-pointer items-center gap-2 rounded-chip px-2.5 py-1.5 aria-selected:bg-surface-2"
                  >
                    <AtSign size={13} className="shrink-0 text-ink-soft" />
                    <span className="truncate font-medium">{p.username}</span>
                    {p.display_name && p.display_name !== p.username && (
                      <span className="truncate text-ink-soft">{p.display_name}</span>
                    )}
                  </li>
                ))}
              </ul>
            )}
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <Button
              type="button"
              size="sm"
              className={DRAFT_BUTTON}
              onClick={submit}
              disabled={!draft.trim() || pending || image.uploading}
            >
              Comment
            </Button>
            {images && <AddImageButton onPick={image.pick} disabled={image.uploading} />}
            <span className="text-xs text-ink-soft">⌘↵ to send</span>
            {field.has && (
              <Button
                type="button"
                size="sm"
                variant="ghost"
                className={DRAFT_QUIET}
                aria-label="Discard comment draft"
                onClick={discard}
              >
                Discard draft
              </Button>
            )}
          </div>
          <ImageStatus uploading={image.uploading} error={image.error} />
          <DraftNotes field={field} saved="" />
        </div>
      )}
      {error && <p className="text-prio-urgent">{String(error.message)}</p>}
    </div>
  );
}

/** The comment thread of a task. */
export function TaskComments({ taskId }: { taskId: number }) {
  const { data: comments = [] } = useTaskComments(taskId);
  const { data: people } = useMentionable(taskId);
  const add = useInvalidating((body: string) => api.addComment(taskId, body), ["comments", "activity"]);
  const remove = useInvalidating((id: number) => api.deleteComment(id), ["comments"]);
  return (
    <CommentThread
      key={taskId}
      draftKey={`task:${taskId}:comment`}
      comments={comments}
      onAdd={(body) => add.mutateAsync(body)}
      onDelete={(id) => remove.mutate(id)}
      people={people}
      images={{ kind: "task", id: taskId }}
      pending={add.isPending}
      error={add.error ?? remove.error}
    />
  );
}
