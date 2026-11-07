import { Link } from "react-router-dom";
import { plainText } from "@/lib/markdown";
import type { Idea } from "@/lib/types";
import { cn } from "@/lib/utils";

/** The idea's number, as people refer to it ("idea #472", TT-063), in a task key's style. */
export function IdeaNumber({ id }: { id: number }) {
  return (
    <span title="Idea number" className="font-mono text-[11px] text-ink-soft">
      #{id}
    </span>
  );
}

/** The problem as clean text, clamped (TT-058): no `**`, list items on their own lines. */
export function IdeaPreview({ text, lines = 3 }: { text: string; lines?: 2 | 3 }) {
  const clean = plainText(text);
  if (!clean) return null;
  return (
    <span
      data-testid="idea-preview"
      className={cn("block whitespace-pre-line text-ink-soft", lines === 2 ? "line-clamp-2 text-xs" : "line-clamp-3")}
    >
      {clean}
    </span>
  );
}

/** "3 tasks · 2 done" and a link to each task, from the list response (TT-058). */
export function Progress({ idea, projectSlug }: { idea: Idea; projectSlug: string }) {
  return (
    <p className="flex flex-wrap items-center gap-x-2 gap-y-1 text-xs text-ink-soft">
      <span>
        {idea.task_count} task{idea.task_count === 1 ? "" : "s"} · {idea.tasks_done} done
      </span>
      {idea.tasks.map((t) => (
        <Link
          key={t.id}
          to={`/p/${projectSlug}/b/${t.board_slug}?task=${t.id}`}
          title={`${t.title} (${t.board_name} · ${t.column_name})`}
          className={cn("font-mono text-[11px] underline-offset-2 hover:text-ink hover:underline", t.done && "line-through")}
        >
          {t.key}
        </Link>
      ))}
    </p>
  );
}
