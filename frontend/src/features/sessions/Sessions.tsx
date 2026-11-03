import { Check, Copy, GitBranch, GitCommitHorizontal, Sparkles } from "lucide-react";
import { useState } from "react";
import { useSearchParams } from "react-router-dom";
import { cn } from "@/lib/utils";
import { useProjects, useSession, useSessions } from "@/lib/queries";
import { useSetSearchParam } from "@/lib/searchParams";
import type { SessionDetail, SessionFilters, SessionStatus } from "@/lib/types";
import { MarkdownBlock } from "../board/MarkdownBlock";

const fmt = (iso: string) =>
  new Date(iso).toLocaleString(undefined, { month: "short", day: "numeric", hour: "2-digit", minute: "2-digit" });
const field = "rounded-chip border border-line bg-bg/40 px-2 py-1 text-sm outline-none focus:border-accent";

export const STATUS_LABEL: Record<SessionStatus, string> = { open: "Open", ended: "Ended", not_closed: "Not closed" };
export const STATUS_TONE: Record<SessionStatus, string> = {
  open: "text-claude",
  ended: "text-ink-soft",
  not_closed: "text-prio-high",
};
const RELATIONS = [
  ["created", "Created"],
  ["worked_on", "Worked on"],
  ["completed", "Completed"],
] as const;

function duration(from: string, to: string) {
  const minutes = Math.max(0, Math.round((new Date(to).getTime() - new Date(from).getTime()) / 60000));
  return minutes < 60 ? `${minutes} min` : `${Math.floor(minutes / 60)} h ${minutes % 60} min`;
}

/** A value with a copy button; copying puts exactly the value on the clipboard. */
function Copyable({ value, label }: { value: string; label: string }) {
  const [done, setDone] = useState(false);
  return (
    <span className="flex min-w-0 items-center gap-1.5">
      <code className="min-w-0 truncate rounded-chip bg-surface-2 px-1.5 py-0.5 text-xs select-all">{value}</code>
      <button
        type="button"
        aria-label={label}
        onClick={() =>
          navigator.clipboard.writeText(value).then(() => {
            setDone(true);
            setTimeout(() => setDone(false), 1500);
          })
        }
        className="rounded-chip p-1 text-ink-soft hover:bg-surface-2 hover:text-ink"
      >
        {done ? <Check size={13} /> : <Copy size={13} />}
      </button>
    </span>
  );
}

/** Claude Code sessions, recorded by the session hook (TT-025). Filters and the open session live in the URL. */
export function Sessions() {
  const [params] = useSearchParams();
  const set = useSetSearchParam();
  const filters: SessionFilters = {
    project: params.get("project") ?? undefined,
    branch: params.get("branch") ?? undefined,
    status: params.get("status") ?? undefined,
    since: params.get("since") ?? undefined,
    until: params.get("until") ?? undefined,
  };
  const { data: sessions = [], isLoading } = useSessions(filters);
  const { data: projects = [] } = useProjects();
  const wanted = params.get("session");
  const current = wanted ?? sessions[0]?.external_session_id ?? null;
  const { data: detail } = useSession(current);
  const projectName = (id: number | null) => projects.find((p) => p.id === id)?.name;
  const filtered = Object.values(filters).some(Boolean);

  return (
    <div className="flex h-full flex-col">
      <div className="flex flex-wrap items-end gap-3 border-b border-line px-6 py-3">
        <h1 className="mr-auto text-xl font-bold">Claude sessions</h1>
        <label className="flex flex-col gap-1 text-xs text-ink-soft">
          Project
          <select value={filters.project ?? ""} onChange={(e) => set("project", e.target.value)} className={field}>
            <option value="">Any project</option>
            {projects.map((p) => (
              <option key={p.id} value={p.id}>
                {p.name}
              </option>
            ))}
          </select>
        </label>
        <label className="flex flex-col gap-1 text-xs text-ink-soft">
          Branch
          <input
            defaultValue={filters.branch ?? ""}
            onBlur={(e) => set("branch", e.target.value.trim())}
            onKeyDown={(e) => e.key === "Enter" && e.currentTarget.blur()}
            placeholder="Any branch"
            className={cn(field, "w-36")}
          />
        </label>
        <label className="flex flex-col gap-1 text-xs text-ink-soft">
          Status
          <select value={filters.status ?? ""} onChange={(e) => set("status", e.target.value)} className={field}>
            <option value="">Any status</option>
            {(Object.keys(STATUS_LABEL) as SessionStatus[]).map((s) => (
              <option key={s} value={s}>
                {STATUS_LABEL[s]}
              </option>
            ))}
          </select>
        </label>
        <label className="flex flex-col gap-1 text-xs text-ink-soft">
          From
          <input type="date" value={filters.since ?? ""} onChange={(e) => set("since", e.target.value)} className={field} />
        </label>
        <label className="flex flex-col gap-1 text-xs text-ink-soft">
          To
          <input type="date" value={filters.until ?? ""} onChange={(e) => set("until", e.target.value)} className={field} />
        </label>
      </div>

      {!isLoading && sessions.length === 0 && !wanted ? (
        <div className="max-w-xl p-8 text-ink-soft">
          {filtered ? (
            <p>No session matches these filters.</p>
          ) : (
            <p>
              Nothing recorded yet. Sessions are recorded by the Claude Code hook in this repository when
              <code> TRACKER_API_TOKEN</code> is set: run <code>make doctor</code> to check the connection.
            </p>
          )}
        </div>
      ) : (
        <div className="grid min-h-0 flex-1 grid-cols-[19rem_1fr] max-md:grid-cols-1">
          <ul className="overflow-y-auto border-r border-line p-3 max-md:border-r-0">
            {sessions.map((s) => (
              <li key={s.id}>
                <button
                  onClick={() => set("session", s.external_session_id)}
                  className={cn(
                    "w-full rounded-chip px-3 py-2 text-left hover:bg-surface-2",
                    s.external_session_id === current && "bg-surface",
                  )}
                >
                  <p className="truncate font-medium">{s.title || `Session ${s.external_session_id.slice(0, 8)}`}</p>
                  <p className="text-xs text-ink-soft">
                    {s.external_session_id.slice(0, 8)} · {fmt(s.started_at)}
                    {projectName(s.project_id) && ` · ${projectName(s.project_id)}`}
                    <span className={cn("ml-1.5", STATUS_TONE[s.status])}>{STATUS_LABEL[s.status]}</span>
                  </p>
                </button>
              </li>
            ))}
          </ul>
          {detail && <Detail detail={detail} project={projectName(detail.project_id)} />}
        </div>
      )}
    </div>
  );
}

function Detail({ detail, project }: { detail: SessionDetail; project?: string }) {
  const resume = `claude --resume ${detail.external_session_id}`;
  const until = detail.ended_at ?? detail.last_active_at ?? detail.started_at;
  return (
    <article className="flex flex-col gap-4 overflow-y-auto p-6">
      <header className="flex flex-col gap-2">
        <h2 className="flex flex-wrap items-center gap-2 text-2xl font-bold">
          <Sparkles size={18} className="text-claude" />
          {detail.title || `Session ${detail.external_session_id.slice(0, 8)}`}
          <span data-testid="session-status" className={cn("text-sm font-semibold", STATUS_TONE[detail.status])}>
            {STATUS_LABEL[detail.status]}
          </span>
        </h2>
        <dl className="grid grid-cols-[8rem_1fr] gap-x-3 gap-y-1 text-sm">
          <dt className="text-ink-soft">Session id</dt>
          <dd>
            <Copyable value={detail.external_session_id} label="Copy the session id" />
          </dd>
          <dt className="text-ink-soft">Resume</dt>
          <dd>
            <Copyable value={resume} label="Copy the resume command" />
          </dd>
          <dt className="text-ink-soft">Started</dt>
          <dd>
            {fmt(detail.started_at)}
            {detail.start_source && <span className="text-ink-soft"> ({detail.start_source})</span>}
          </dd>
          <dt className="text-ink-soft">{detail.ended_at ? "Ended" : "Last active"}</dt>
          <dd>
            {fmt(until)} · {duration(detail.started_at, until)}
            {detail.end_reason && <span className="text-ink-soft"> ({detail.end_reason})</span>}
          </dd>
          {project && (
            <>
              <dt className="text-ink-soft">Project</dt>
              <dd>{project}</dd>
            </>
          )}
          {(detail.git_branch || detail.git_commit) && (
            <>
              <dt className="text-ink-soft">Git</dt>
              <dd className="flex flex-wrap items-center gap-3">
                {detail.git_branch && (
                  <span className="flex items-center gap-1">
                    <GitBranch size={12} /> {detail.git_branch}
                  </span>
                )}
                {detail.git_commit && (
                  <span className="flex items-center gap-1">
                    <GitCommitHorizontal size={12} /> {detail.git_commit}
                  </span>
                )}
              </dd>
            </>
          )}
          {detail.model && (
            <>
              <dt className="text-ink-soft">Model</dt>
              <dd>
                {detail.model}
                {detail.claude_code_version && <span className="text-ink-soft"> · Claude Code {detail.claude_code_version}</span>}
              </dd>
            </>
          )}
          {detail.cwd && (
            <>
              <dt className="text-ink-soft">Folder</dt>
              <dd className="truncate">{detail.cwd}</dd>
            </>
          )}
        </dl>
      </header>
      {detail.summary && (
        <section className="rounded-card bg-claude-soft p-4">
          <MarkdownBlock text={detail.summary} empty="" />
        </section>
      )}
      {RELATIONS.map(([relation, label]) => {
        const tasks = detail.tasks.filter((t) => t.relation === relation);
        if (!tasks.length) return null;
        return (
          <section key={relation} aria-label={label}>
            <h3 className="mb-1 font-bold">{label}</h3>
            <ul className="flex flex-col gap-1">
              {tasks.map((t) => (
                <li key={t.task_id}>{t.title}</li>
              ))}
            </ul>
          </section>
        );
      })}
      {detail.notes.length > 0 && (
        <section>
          <h3 className="mb-1 font-bold">Notes</h3>
          <ol className="flex flex-col gap-2 border-l-2 border-claude/30 pl-4">
            {detail.notes.map((n, i) => (
              <li key={i}>
                <time className="text-xs text-ink-soft">{fmt(n.at)}</time>
                <MarkdownBlock text={n.text} empty="" />
              </li>
            ))}
          </ol>
        </section>
      )}
    </article>
  );
}
