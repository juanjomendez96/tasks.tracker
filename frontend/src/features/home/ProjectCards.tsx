import { useState } from "react";
import { Link } from "react-router-dom";
import { Button } from "@/components/ui/button";
import { useMe } from "@/lib/auth";
import type { HomeProject } from "@/lib/types";
import { NewProjectDialog } from "../projects/NewProjectDialog";
import { Block } from "./Block";

function changes(p: HomeProject) {
  if (p.changed === null) return "Not opened yet";
  if (p.changed === 0) return "No changes since your last visit";
  return `${p.changed} ${p.changed === 1 ? "change" : "changes"} since your last visit`;
}

function Figure({ label, value, tone }: { label: string; value: number; tone?: string }) {
  return (
    <div className="flex flex-col">
      <dt className="text-[11px] text-ink-soft">{label}</dt>
      <dd className={tone ?? "font-bold tabular-nums"}>{value}</dd>
    </div>
  );
}

/** One card per project I am a member of (TT-064, D9); admins also get Analytics' numbers (D10). */
function ProjectCard({ project: p }: { project: HomeProject }) {
  const to = p.board_slug ? `/p/${p.slug}/b/${p.board_slug}` : `/p/${p.slug}`;
  return (
    <li>
      <Link
        to={to}
        className="flex flex-col gap-2 rounded-card border border-line bg-surface p-3 transition-colors hover:border-ink-soft"
      >
        <span className="flex min-w-0 items-center gap-2">
          <span className="h-2.5 w-2.5 shrink-0 rounded-full" style={{ background: p.color }} />
          <span className="font-mono text-xs text-ink-soft">{p.key}</span>
          <span className="truncate font-bold">{p.name}</span>
          <span className="ml-auto shrink-0 rounded-chip bg-surface-2 px-2 py-0.5 text-[11px] text-ink-soft">{p.my_role}</span>
        </span>
        <dl className="flex gap-5 text-sm">
          <Figure label="Open" value={p.open_tasks} />
          <Figure label="Assigned to me" value={p.assigned_to_me} />
        </dl>
        {p.kpis && (
          <dl className="flex gap-5 border-t border-line pt-2 text-sm" aria-label="Analytics">
            <Figure label={`Done, ${p.kpis.period} days`} value={p.kpis.throughput} />
            <Figure label="Overdue" value={p.kpis.overdue} tone={p.kpis.overdue ? "font-bold tabular-nums text-prio-urgent" : undefined} />
            <Figure
              label="Over WIP limit"
              value={p.kpis.wip_over_limit}
              tone={p.kpis.wip_over_limit ? "font-bold tabular-nums text-prio-urgent" : undefined}
            />
          </dl>
        )}
        <span className="text-xs text-ink-soft">{changes(p)}</span>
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
              <p className="text-ink-soft">
                A project groups the boards, tasks and ideas for one thing you are working on.
              </p>
              <Button onClick={() => setCreating(true)}>Create a project</Button>
              <NewProjectDialog open={creating} onClose={() => setCreating(false)} />
            </>
          ) : (
            <p className="text-ink-soft">Ask an administrator to add you to one.</p>
          )}
        </div>
      )}
      {!!projects?.length && (
        <ul className="grid grid-cols-1 gap-2 md:grid-cols-2 xl:grid-cols-1">
          {projects.map((p) => (
            <ProjectCard key={p.id} project={p} />
          ))}
        </ul>
      )}
    </Block>
  );
}
