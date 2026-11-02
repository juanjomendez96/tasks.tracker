import { Sparkles, Trash2, User } from "lucide-react";
import { useState } from "react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { api } from "@/lib/api";
import { useInvalidating, useTaskComments } from "@/lib/queries";
import { MarkdownBlock } from "./MarkdownBlock";

const formatMoment = (iso: string) =>
  new Date(iso).toLocaleString(undefined, { month: "short", day: "numeric", hour: "numeric", minute: "2-digit" });

/** The comment thread of a task: oldest first, with a box to add one. */
export function TaskComments({ taskId }: { taskId: number }) {
  const { data: comments = [] } = useTaskComments(taskId);
  const [draft, setDraft] = useState("");
  const add = useInvalidating((body: string) => api.addComment(taskId, body), ["comments", "activity"]);
  const remove = useInvalidating((id: number) => api.deleteComment(id), ["comments"]);
  const submit = () => {
    const body = draft.trim();
    if (body) add.mutate(body, { onSuccess: () => setDraft("") });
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
                <button
                  type="button"
                  aria-label="Delete comment"
                  title="Delete comment"
                  onClick={() => remove.mutate(c.id)}
                  className="ml-auto rounded p-1 opacity-0 group-hover:opacity-100 hover:bg-surface-2 hover:text-ink focus:opacity-100"
                >
                  <Trash2 size={13} />
                </button>
              </div>
              <MarkdownBlock text={c.body} empty="" />
            </li>
          ))}
        </ol>
      )}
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
          <Button type="button" size="sm" onClick={submit} disabled={!draft.trim() || add.isPending}>
            Comment
          </Button>
          <span className="text-xs text-ink-soft">⌘↵ to send</span>
        </div>
        {(add.error || remove.error) && <p className="text-prio-urgent">{String((add.error ?? remove.error)?.message)}</p>}
      </div>
    </div>
  );
}
