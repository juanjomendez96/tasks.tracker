import {
  Bot,
  ChevronRight,
  ChevronsDownUp,
  ChevronsUpDown,
  FolderGit2,
  GitBranch,
  GitCommitHorizontal,
  Sparkles,
} from "lucide-react";
import { useSearchParams } from "react-router-dom";
import { CopyButton } from "@/components/ui/copy-button";
import { useMe } from "@/lib/auth";
import { cn } from "@/lib/utils";
import { useAgentsExpanded } from "./expanded";
import { useProjects, useSession, useSessions } from "@/lib/queries";
import { useSetSearchParam } from "@/lib/searchParams";
import type { ClaudeSession as Session, SessionDetail, SessionFilters, SessionStatus } from "@/lib/types";
import { MarkdownBlock } from "../board/MarkdownBlock";

const fmt = (iso: string) =>
  new Date(iso).toLocaleString(undefined, { month: "short", day: "numeric", hour: "2-digit", minute: "2-digit" });
const field = "rounded-chip border border-line bg-bg/40 px-2 py-1 text-sm outline-none focus:border-accent";
const toolButton =
  "grid h-[30px] w-[30px] place-items-center rounded-chip border border-line bg-surface text-ink-soft hover:bg-surface-2 hover:text-ink max-md:h-11 max-md:w-11";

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

/** The last folder of a path: enough to tell worktrees apart in a list. */
const folder = (p: string | null) => (p ? p.split("/").filter(Boolean).pop() : undefined);
const nameOf = (s: Session) =>
  s.agent_type ? `Agent ${s.agent_type}` : s.title || `Session ${s.external_session_id.slice(0, 8)}`;

function duration(from: string, to: string) {
  const minutes = Math.max(0, Math.round((new Date(to).getTime() - new Date(from).getTime()) / 60000));
  return minutes < 60 ? `${minutes} min` : `${Math.floor(minutes / 60)} h ${minutes % 60} min`;
}

/** A value with a copy button; copying puts exactly the value on the clipboard. */
function Copyable({ value, label }: { value: string; label: string }) {
  return (
    <span className="flex min-w-0 flex-wrap items-center gap-1.5">
      <code className="min-w-0 truncate rounded-chip bg-surface-2 px-1.5 py-0.5 text-xs select-all">{value}</code>
      <CopyButton plain value={value} ariaLabel={label} className="rounded-chip p-1 text-ink-soft hover:bg-surface-2 hover:text-ink" />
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
  // Background agents (TT-027) are listed under the session that started them when it is listed too.
  const listed = new Set(sessions.map((s) => s.id));
  const top = sessions.filter((s) => s.parent_id === null || !listed.has(s.parent_id));
  const agentsOf = (id: number) => sessions.filter((s) => s.parent_id === id);
  const filtered = Object.values(filters).some(Boolean);
  // TT-061: agents fold under their session; the choice is this person's, in this browser.
  const folding = useAgentsExpanded(useMe()?.username ?? "");
  const withAgents = top.filter((s) => agentsOf(s.id).length > 0).map((s) => s.id);

  return (
    <div className="flex h-full flex-col">
      <div className="flex flex-wrap items-end gap-3 border-b border-line px-6 py-3">
        <h1 className="mr-auto text-xl font-bold">Claude sessions</h1>
        {withAgents.length > 0 && (
          // icons only, so the filters keep their one line; the names are the labels and tooltips
          <div className="flex gap-1">
            <button
              type="button"
              aria-label="Collapse all"
              title="Collapse all agents"
              onClick={() => folding.setAll(withAgents, false)}
              className={toolButton}
            >
              <ChevronsDownUp size={15} />
            </button>
            <button
              type="button"
              aria-label="Expand all"
              title="Expand all agents"
              onClick={() => folding.setAll(withAgents, true)}
              className={toolButton}
            >
              <ChevronsUpDown size={15} />
            </button>
          </div>
        )}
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
            {top.map((s) => {
              const agents = agentsOf(s.id);
              const running = agents.some((a) => a.status === "open");
              const shown = agents.length > 0 && folding.isExpanded(s.id, running);
              return (
                <li key={s.id}>
                  <Row session={s} current={current} project={projectName(s.project_id)} onOpen={(id) => set("session", id)} />
                  {agents.length > 0 && (
                    <AgentsToggle
                      agents={agents}
                      expanded={shown}
                      controls={`agents-${s.id}`}
                      onToggle={() => folding.toggle(s.id, running)}
                    />
                  )}
                  {shown && (
                    <ul id={`agents-${s.id}`} aria-label="Agents" className="animate-fade-in ml-4 border-l border-line pl-2">
                      {agents.map((a) => (
                        <li key={a.id}>
                          <Row session={a} current={current} onOpen={(id) => set("session", id)} />
                        </li>
                      ))}
                    </ul>
                  )}
                </li>
              );
            })}
          </ul>
          {detail && (
            <Detail
              detail={detail}
              project={projectName(detail.project_id)}
              agents={agentsOf(detail.id)}
              parent={sessions.find((s) => s.id === detail.parent_id)}
              onOpen={(id) => set("session", id)}
            />
          )}
        </div>
      )}
    </div>
  );
}

/** Shows or hides a session's agents (TT-061), and says what is inside while they are hidden. */
function AgentsToggle({
  agents,
  expanded,
  controls,
  onToggle,
}: {
  agents: Session[];
  expanded: boolean;
  controls: string;
  onToggle: () => void;
}) {
  const running = agents.filter((a) => a.status === "open").length;
  const newest = agents.reduce((a, b) => (b.started_at > a.started_at ? b : a));
  return (
    <button
      type="button"
      aria-expanded={expanded}
      aria-controls={controls}
      onClick={onToggle}
      className="ml-1 flex w-[calc(100%-0.25rem)] items-center gap-1.5 rounded-chip px-2 py-1 text-left text-xs text-ink-soft hover:bg-surface-2 hover:text-ink max-md:min-h-11"
    >
      <ChevronRight size={13} aria-hidden className={cn("shrink-0 transition-transform", expanded && "rotate-90")} />
      <span className="truncate">
        {agents.length} {agents.length === 1 ? "agent" : "agents"} ·{" "}
        <span className={cn(running > 0 && "text-claude")}>{running} open</span> · newest {fmt(newest.started_at)}
      </span>
    </button>
  );
}

/** One session in the list: name, short id, start, project, status, and where it worked. */
function Row({ session: s, current, project, onOpen }: { session: Session; current: string | null; project?: string; onOpen: (id: string) => void }) {
  return (
    <button
      onClick={() => onOpen(s.external_session_id)}
      className={cn("w-full rounded-chip px-3 py-2 text-left hover:bg-surface-2", s.external_session_id === current && "bg-surface")}
    >
      <p className="flex items-center gap-1.5 truncate font-medium">
        {s.agent_type && <Bot size={13} className="shrink-0 text-claude" />}
        {nameOf(s)}
      </p>
      <p className="text-xs text-ink-soft">
        {s.external_session_id.slice(0, 8)} · {fmt(s.started_at)}
        {project && ` · ${project}`}
        <span className={cn("ml-1.5", STATUS_TONE[s.status])}>{STATUS_LABEL[s.status]}</span>
      </p>
      {(s.git_branch || s.cwd) && (
        <p className="flex min-w-0 items-center gap-2 text-xs text-ink-soft">
          {s.git_branch && (
            <span className="flex min-w-0 items-center gap-1 truncate">
              <GitBranch size={11} className="shrink-0" /> {s.git_branch}
            </span>
          )}
          {s.cwd && (
            <span className="flex min-w-0 items-center gap-1 truncate" title={s.cwd}>
              <FolderGit2 size={11} className="shrink-0" /> {folder(s.cwd)}
            </span>
          )}
        </p>
      )}
    </button>
  );
}

function Detail({
  detail,
  project,
  agents,
  parent,
  onOpen,
}: {
  detail: SessionDetail;
  project?: string;
  agents: Session[];
  parent?: Session;
  onOpen: (id: string) => void;
}) {
  const resume = `claude --resume ${detail.external_session_id}`;
  const until = detail.ended_at ?? detail.last_active_at ?? detail.started_at;
  return (
    <article className="flex flex-col gap-4 overflow-y-auto p-6">
      <header className="flex flex-col gap-2">
        <h2 className="flex flex-wrap items-center gap-2 text-2xl font-bold">
          <Sparkles size={18} className="text-claude" />
          {detail.agent_type && <Bot size={18} className="text-claude" />}
          {nameOf(detail)}
          <span data-testid="session-status" className={cn("text-sm font-semibold", STATUS_TONE[detail.status])}>
            {STATUS_LABEL[detail.status]}
          </span>
        </h2>
        <dl className="grid grid-cols-[8rem_1fr] gap-x-3 gap-y-1 text-sm">
          <dt className="text-ink-soft">Session id</dt>
          <dd>
            <Copyable value={detail.external_session_id} label="Copy the session id" />
          </dd>
          {detail.agent_type ? (
            <>
              <dt className="text-ink-soft">Agent</dt>
              <dd>{detail.agent_type}</dd>
              {parent && (
                <>
                  <dt className="text-ink-soft">Started by</dt>
                  <dd>
                    <button type="button" onClick={() => onOpen(parent.external_session_id)} className="text-left hover:underline">
                      Started by {nameOf(parent)}
                    </button>
                  </dd>
                </>
              )}
            </>
          ) : (
            <>
              <dt className="text-ink-soft">Resume</dt>
              <dd>
                <Copyable value={resume} label="Copy the resume command" />
              </dd>
            </>
          )}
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
              <dt className="text-ink-soft">Worktree</dt>
              <dd className="truncate" title={detail.cwd}>
                {detail.cwd}
              </dd>
            </>
          )}
        </dl>
      </header>
      {detail.summary && (
        <section className="rounded-card bg-claude-soft p-4">
          <MarkdownBlock text={detail.summary} empty="" />
        </section>
      )}
      {agents.length > 0 && (
        <section aria-label="Agents">
          <h3 className="mb-1 font-bold">Agents</h3>
          <ul className="flex flex-col gap-1">
            {agents.map((a) => (
              <li key={a.id}>
                <button type="button" onClick={() => onOpen(a.external_session_id)} className="flex flex-wrap items-center gap-2 text-left hover:underline">
                  <Bot size={13} className="text-claude" /> {a.agent_type}
                  <span className={cn("text-xs", STATUS_TONE[a.status])}>{STATUS_LABEL[a.status]}</span>
                  {a.git_branch && <span className="text-xs text-ink-soft">{a.git_branch}</span>}
                  {a.cwd && <span className="text-xs text-ink-soft">{folder(a.cwd)}</span>}
                  <span className="text-xs text-ink-soft">{duration(a.started_at, a.ended_at ?? a.last_active_at ?? a.started_at)}</span>
                </button>
              </li>
            ))}
          </ul>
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
