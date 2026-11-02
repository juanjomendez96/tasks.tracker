import { GitBranch, Sparkles } from "lucide-react";
import { useState } from "react";
import Markdown from "react-markdown";
import { cn } from "@/lib/utils";
import { useProjects, useSession, useSessions } from "@/lib/queries";

const fmt = (iso: string) =>
  new Date(iso).toLocaleString(undefined, { month: "short", day: "numeric", hour: "2-digit", minute: "2-digit" });

export function Sessions() {
  const { data: sessions = [] } = useSessions();
  const { data: projects = [] } = useProjects();
  const [selected, setSelected] = useState<number | null>(null);
  const current = selected ?? sessions[0]?.id ?? null;
  const { data: detail } = useSession(current);
  const projectName = (id: number | null) => projects.find((p) => p.id === id)?.name;

  if (sessions.length === 0)
    return (
      <div className="mx-auto max-w-xl p-8">
        <h1 className="mb-2 text-2xl font-bold">Claude sessions</h1>
        <p className="text-ink-soft">
          Nothing logged yet. In a Claude Code session with the tracker connected, ask Claude to
          call <code>start_session</code>; its notes and summary will appear here.
        </p>
      </div>
    );

  return (
    <div className="grid h-full grid-cols-[18rem_1fr] max-md:grid-cols-1">
      <ul className="overflow-y-auto border-r border-line p-3 max-md:border-r-0">
        {sessions.map((s) => (
          <li key={s.id}>
            <button
              onClick={() => setSelected(s.id)}
              className={cn(
                "w-full rounded-chip px-3 py-2 text-left hover:bg-surface-2",
                s.id === current && "bg-surface",
              )}
            >
              <p className="truncate font-medium">{s.title || s.external_session_id}</p>
              <p className="text-xs text-ink-soft">
                {fmt(s.started_at)}
                {projectName(s.project_id) && `, ${projectName(s.project_id)}`}
                {!s.ended_at && <span className="ml-1.5 text-claude">live</span>}
              </p>
            </button>
          </li>
        ))}
      </ul>

      {detail && (
        <article className="flex flex-col gap-4 overflow-y-auto p-6">
          <header>
            <h1 className="flex items-center gap-2 text-2xl font-bold">
              <Sparkles size={18} className="text-claude" />
              {detail.title || detail.external_session_id}
            </h1>
            <p className="flex flex-wrap items-center gap-3 text-xs text-ink-soft">
              {detail.model}
              {detail.git_branch && (
                <span className="flex items-center gap-1">
                  <GitBranch size={12} /> {detail.git_branch}
                </span>
              )}
              {detail.cwd}
            </p>
          </header>
          {detail.summary && (
            <section className="rounded-card bg-claude-soft p-4 [&_li]:ml-4 [&_li]:list-disc [&_p]:my-1">
              <Markdown>{detail.summary}</Markdown>
            </section>
          )}
          {detail.tasks.length > 0 && (
            <section>
              <h2 className="mb-1 font-bold">Tasks</h2>
              <ul className="flex flex-col gap-1">
                {detail.tasks.map((t) => (
                  <li key={`${t.task_id}-${t.relation}`}>
                    {t.title} <span className="text-xs text-ink-soft">{t.relation.replace("_", " ")}</span>
                  </li>
                ))}
              </ul>
            </section>
          )}
          {detail.notes.length > 0 && (
            <section>
              <h2 className="mb-1 font-bold">Notes</h2>
              <ol className="flex flex-col gap-2 border-l-2 border-claude/30 pl-4">
                {detail.notes.map((n, i) => (
                  <li key={i}>
                    <time className="text-xs text-ink-soft">{fmt(n.at)}</time>
                    <div className="[&_p]:my-0.5">
                      <Markdown>{n.text}</Markdown>
                    </div>
                  </li>
                ))}
              </ol>
            </section>
          )}
        </article>
      )}
    </div>
  );
}
