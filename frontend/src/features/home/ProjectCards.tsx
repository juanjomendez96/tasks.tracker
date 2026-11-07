import { useState } from "react";
import { Link } from "react-router-dom";
import { Button } from "@/components/ui/button";
import { useMe } from "@/lib/auth";
import type { HomeProject } from "@/lib/types";
import { NewProjectDialog } from "../projects/NewProjectDialog";
import { Block } from "./Block";

/** Analytics' numbers for a project admin (TT-064, D10), as one quiet line. */
function adminLine(k: NonNullable<HomeProject["kpis"]>) {
  const parts = [`${k.throughput} done in ${k.period} days`, `${k.overdue} overdue`];
  if (k.wip_over_limit) parts.push(`${k.wip_over_limit} over WIP limit`);
  return parts.join(", ");
}

/** One row per project I am a member of (TT-064 D9, TT-066): dot, name, role, open and mine, and what
 * changed since my last visit. */
function ProjectRow({ project: p }: { project: HomeProject }) {
  const to = p.board_slug ? `/p/${p.slug}/b/${p.board_slug}` : `/p/${p.slug}`;
  return (
    <li>
      <Link to={to} className="-mx-2 flex flex-col gap-0.5 rounded-chip px-2 py-1.5 hover:bg-surface-2/70">
        <span className="flex min-w-0 items-center gap-2">
          <span className="h-2.5 w-2.5 shrink-0 rounded-full" style={{ background: p.color }} />
          <span className="truncate text-sm font-semibold">{p.name}</span>
          <span className="shrink-0 rounded-full border border-line px-1.5 text-[11px] text-ink-soft">{p.my_role}</span>
          {!!p.changed && (
            <span
              title="Changes by others since your last visit"
              className="ml-auto shrink-0 rounded-full bg-accent/15 px-2 text-[11px] font-semibold text-ink"
            >
              {p.changed} {p.changed === 1 ? "change" : "changes"}
            </span>
          )}
          {p.changed === null && <span className="ml-auto shrink-0 text-[11px] text-ink-soft">Not opened yet</span>}
        </span>
        <span className="truncate pl-[1.125rem] text-xs text-ink-soft">
          {p.open_tasks} open · {p.assigned_to_me} mine
          {p.kpis && <span title="Analytics, last 30 days"> · {adminLine(p.kpis)}</span>}
        </span>
      </Link>
    </li>
  );
}

export function ProjectCards({ projects }: { projects: HomeProject[] | undefined }) {
  const admin = useMe()?.app_role === "admin";
  const [creating, setCreating] = useState(false);
  return (
    <Block id="home-projects" title="My projects">
      {projects?.length === 0 && (
        // Replaces the old "No projects yet" page (TT-064).
        <div className="flex flex-col items-start gap-2 text-sm">
          <p>You are not a member of any project yet.</p>
          {admin ? (
            <>
              <p className="text-ink-soft">A project groups the boards, tasks and ideas for one thing you are working on.</p>
              <Button size="sm" onClick={() => setCreating(true)}>
                Create a project
              </Button>
              <NewProjectDialog open={creating} onClose={() => setCreating(false)} />
            </>
          ) : (
            <p className="text-ink-soft">Ask an administrator to add you to one.</p>
          )}
        </div>
      )}
      {!!projects?.length && (
        <ul className="flex flex-col">
          {projects.map((p) => (
            <ProjectRow key={p.id} project={p} />
          ))}
        </ul>
      )}
    </Block>
  );
}
