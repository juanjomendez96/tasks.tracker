import { Sparkles, Trash2, User } from "lucide-react";
import { useState } from "react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { api } from "@/lib/api";
import { useInvalidating, useTaskComments } from "@/lib/queries";
import type { Comment } from "@/lib/types";
import { MarkdownBlock } from "./MarkdownBlock";

const formatMoment = (iso: string) =>
  new Date(iso).toLocaleString(undefined, { month: "short", day: "numeric", hour: "numeric", minute: "2-digit" });

/** A comment thread, oldest first, with a box to add one. Used for tasks and for canvas notes. */
export function CommentThread({
  comments,
  onAdd,
  onDelete,
  canComment = true,
  canDelete = true,
  pending = false,
  error = null,
}: {
  comments: Comment[];
  onAdd: (body: string) => Promise<unknown>;
  onDelete: (id: number) => void;
  canComment?: boolean;
  canDelete?: boolean;
  pending?: boolean;
  error?: Error | null;
}) {
  const [draft, setDraft] = useState("");
  const submit = () => {
    const body = draft.trim();
    if (body) onAdd(body)
        .then(() => setDraft(""))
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
              <MarkdownBlock text={c.body} empty="" />
            </li>
          ))}
        </ol>
      )}
      {canComment && (
        <div className="flex flex-col gap-2">
          <textarea
            aria-label="Write a comment"
            rows={3}
            value={draft}
            placeholder="Write a comment (markdown)…"
            onChange={(e) => setDraft(e.target.value)}
            onKeyDown={(e) => e.key === "Enter" && (e.metaKey || e.ctrlKey) && submit()}
            className="w-full resize-y rounded-chip border border-line bg-bg/40 px-3 py-2 outline-none focus:border-accent"
          />
          <div className="flex items-center gap-2">
            <Button type="button" size="sm" onClick={submit} disabled={!draft.trim() || pending}>
              Comment
            </Button>
            <span className="text-xs text-ink-soft">⌘↵ to send</span>
          </div>
        </div>
      )}
      {error && <p className="text-prio-urgent">{String(error.message)}</p>}
    </div>
  );
}

/** The comment thread of a task. */
export function TaskComments({ taskId }: { taskId: number }) {
  const { data: comments = [] } = useTaskComments(taskId);
  const add = useInvalidating((body: string) => api.addComment(taskId, body), ["comments", "activity"]);
  const remove = useInvalidating((id: number) => api.deleteComment(id), ["comments"]);
  return (
    <CommentThread
      comments={comments}
      onAdd={(body) => add.mutateAsync(body)}
      onDelete={(id) => remove.mutate(id)}
      pending={add.isPending}
      error={add.error ?? remove.error}
    />
  );
}
