import { Bot, GitBranch } from "lucide-react";
import { Link } from "react-router-dom";
import { useMe } from "@/lib/auth";
import type { HomeData, HomeSession } from "@/lib/types";
import { IdeaNumber } from "../ideas/IdeaParts";
import { StatusBadge } from "../ideas/status";
import { Block, blockAction } from "./Block";

/** "2 h 5 min", "12 min", "just started": how long a session has been running. */
export function runTime(startedAt: string, now = Date.now()) {
  const minutes = Math.max(0, Math.floor((now - new Date(startedAt).getTime()) / 60_000));
  if (minutes < 1) return "just started";
  const hours = Math.floor(minutes / 60);
  return hours ? `${hours} h ${minutes % 60} min` : `${minutes} min`;
}

function SessionRow({ session: s, agent = false }: { session: HomeSession; agent?: boolean }) {
  const name = agent ? `Agent: ${s.agent_type ?? "background"}` : s.title || s.git_branch || "Claude session";
  return (
    <li className={agent ? "pl-5" : ""}>
      <Link to={`/sessions?session=${s.id}`} className="-mx-2 flex flex-col rounded-chip px-2 py-1 hover:bg-surface-2/70">
        <span className="flex min-w-0 items-center gap-1.5 text-sm">
          <Bot size={13} className="shrink-0 text-claude" aria-hidden />
          <span className="truncate">{name}</span>
          <span className="ml-auto shrink-0 text-[11px] text-ink-soft tabular-nums">{runTime(s.started_at)}</span>
        </span>
        {!agent && (
          <span className="flex min-w-0 items-center gap-1.5 pl-[1.2rem] text-xs text-ink-soft">
            <span className="truncate">{s.project_name ?? "No project"}</span>
            {s.git_branch && (
              <span className="inline-flex min-w-0 items-center gap-0.5 font-mono text-[11px]">
                <GitBranch size={11} aria-hidden /> <span className="truncate">{s.git_branch}</span>
              </span>
            )}
          </span>
        )}
      </Link>
      {s.agents.length > 0 && (
        <ul aria-label={`Agents of ${name}`} className="flex flex-col">
          {s.agents.map((a) => (
            <SessionRow key={a.id} session={a} agent />
          ))}
        </ul>
      )}
    </li>
  );
}

/** Ideas and Claude (TT-065): my open ideas, newest first, and what Claude is running for me now. */
export function IdeasAndClaude({ block }: { block: HomeData["ideas_and_claude"] | undefined }) {
  const me = useMe()?.username ?? "";
  return (
    <Block id="home-ideas-claude" title="Ideas and Claude">
      <div className="flex items-center gap-2">
        <h3 className="mr-auto text-xs font-semibold text-ink-soft">My open ideas</h3>
        <Link to={`/ideas?inventor=${encodeURIComponent(me)}`} className={blockAction}>
          All my ideas{block ? ` (${block.open_ideas})` : ""}
        </Link>
      </div>
      {block && !block.ideas.length && <p className="text-sm text-ink-soft">You have no open ideas.</p>}
      {!!block?.ideas.length && (
        <ul aria-label="My open ideas" className="flex flex-col">
          {block.ideas.map((i) => (
            <li key={i.id}>
              <Link to={`/ideas?idea=${i.id}`} className="-mx-2 flex min-w-0 items-center gap-2 rounded-chip px-2 py-1 hover:bg-surface-2/70">
                <IdeaNumber id={i.id} />
                <span className="min-w-0 flex-1 truncate text-sm">{i.title}</span>
                <StatusBadge idea={i} />
              </Link>
            </li>
          ))}
        </ul>
      )}
      <div className="flex items-center gap-2 pt-2">
        <h3 className="mr-auto text-xs font-semibold text-ink-soft">Claude, running now</h3>
        <Link to="/sessions" className={blockAction}>
          Sessions
        </Link>
      </div>
      {block && !block.sessions.length && <p className="text-sm text-ink-soft">Claude isn't running anything for you.</p>}
      {!!block?.sessions.length && (
        <ul aria-label="Claude, running now" className="flex flex-col">
          {block.sessions.map((s) => (
            <SessionRow key={s.id} session={s} />
          ))}
        </ul>
      )}
    </Block>
  );
}
