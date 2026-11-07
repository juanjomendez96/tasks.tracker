import { Archive, ArrowUpRight, Lightbulb, Plus, RotateCcw, Zap } from "lucide-react";
import { useEffect, useState } from "react";
import { useParams, useSearchParams } from "react-router-dom";
import { Button } from "@/components/ui/button";
import { api } from "@/lib/api";
import { useIdeas, useInvalidating, useProjects } from "@/lib/queries";
import type { Idea, IdeaSort, IdeaStatus } from "@/lib/types";
import { cn } from "@/lib/utils";
import { IdeaDialog } from "./IdeaDialog";
import { NewIdeaDialog } from "./NewIdeaDialog";
import { PromoteDialog } from "./PromoteDialog";
import { useDialogParam, useSetSearchParam } from "@/lib/searchParams";

const TABS = [
  { id: "open", label: "Open" },
  { id: "promoted", label: "Turned into tasks" },
  { id: "discarded", label: "Discarded" },
] as const;
const SORTS: { id: IdeaSort; label: string }[] = [
  { id: "newest", label: "Newest" },
  { id: "quick_wins", label: "Quick wins first" },
  { id: "impact", label: "Highest impact" },
  { id: "effort", label: "Lowest effort" },
];

function Pips({ label, value }: { label: string; value: number | null }) {
  if (value === null) return null;
  return (
    <span className="flex items-center gap-1 text-xs text-ink-soft" title={`${label} ${value} of 5`}>
      {label}
      <span className="flex gap-0.5" aria-hidden>
        {[1, 2, 3, 4, 5].map((n) => (
          <span key={n} className={cn("h-1.5 w-1.5 rounded-full", n <= value ? "bg-ink-soft" : "bg-line")} />
        ))}
      </span>
      <span className="sr-only">{value} of 5</span>
    </span>
  );
}

const isQuickWin = (i: Idea) => i.impact !== null && i.effort !== null && i.impact >= 4 && i.effort <= 2;

/** Ideas of one project (/p/:slug/ideas) or of all projects (/ideas). */
export function Ideas() {
  const { slug } = useParams();
  const [params] = useSearchParams();
  const setParam = useSetSearchParam();
  const { data: projects = [] } = useProjects();
  const scoped = projects.find((p) => p.slug === slug);
  const pickedProject = Number(params.get("project")) || undefined; // All ideas' project picker (TT-057)
  const projectId = slug ? scoped?.id : pickedProject;
  // On a project route, ideas wait for that project's id: never the all-projects list (TT-038).
  const ready = !slug || projectId !== undefined;

  const tab = params.get("tab") ?? "open";
  const sort = (params.get("sort") ?? "newest") as IdeaSort;
  const tag = params.get("tag") ?? "";
  const { data: fetched = [], isLoading } = useIdeas({ project: projectId, status: tab, sort }, ready);
  const ideas = tag ? fetched.filter((i) => i.tags.includes(tag)) : fetched;
  const allTags = [...new Set(fetched.flatMap((i) => i.tags))].sort();

  const wanted = Number(params.get("idea")) || null;
  const { data: all = [], isSuccess: allLoaded } = useIdeas({ project: projectId }, ready);
  const dialog = useDialogParam("idea");
  // An idea made a moment ago may not be in the list yet.
  const [fresh, setFresh] = useState<Idea | null>(null);
  const [creating, setCreating] = useState(false);
  const [promoting, setPromoting] = useState<Idea | null>(null);
  const setStatus = useInvalidating(
    ({ id, status }: { id: number; status: IdeaStatus }) => api.updateIdea(id, { status }),
    ["ideas", "idea"],
  );
  // ?idea=ID is the open dialog (TT-057); an idea that is not in this list (another project's, deleted,
  // hidden) opens nothing and the parameter goes.
  const shown = (wanted && (all.find((i) => i.id === wanted) ?? (fresh?.id === wanted ? fresh : null))) || null;
  useEffect(() => {
    if (wanted && allLoaded && !shown) dialog.drop();
  }, [wanted, allLoaded, shown, dialog]);
  const closeEditor = dialog.close;
  const projectName = (id: number) => projects.find((p) => p.id === id)?.name;

  return (
    <div className="relative mx-auto flex h-full max-w-6xl flex-col gap-4 overflow-y-auto px-6 pt-4 pb-12 max-md:px-3">
      <div className="flex flex-wrap items-center gap-3">
        <h1 className="text-2xl font-bold">{slug ? "Ideas" : "All ideas"}</h1>
        {!slug && (
          <select
            aria-label="Project"
            value={pickedProject ?? ""}
            onChange={(e) => setParam("project", e.target.value)}
            className="rounded-chip border border-line bg-surface px-2 py-1"
          >
            <option value="">All projects</option>
            {projects.map((p) => (
              <option key={p.id} value={p.id}>
                {p.name}
              </option>
            ))}
          </select>
        )}
        <Button className="ml-auto" onClick={() => setCreating(true)} disabled={projects.length === 0}>
          <Plus size={14} /> New idea
        </Button>
      </div>

      <div className="flex flex-wrap items-center gap-2">
        <div className="flex gap-1" role="tablist" aria-label="Idea status">
          {TABS.map((t) => (
            <button
              key={t.id}
              role="tab"
              aria-selected={tab === t.id}
              onClick={() => setParam("tab", t.id === "open" ? "" : t.id)}
              className={cn(
                "rounded-chip px-3 py-1.5",
                tab === t.id ? "bg-surface font-medium shadow-[0_1px_0_var(--line)]" : "text-ink-soft hover:bg-surface-2",
              )}
            >
              {t.label}
            </button>
          ))}
        </div>
        <select aria-label="Sort ideas" value={sort} onChange={(e) => setParam("sort", e.target.value === "newest" ? "" : e.target.value)} className="ml-auto rounded-chip border border-line bg-surface px-2 py-1">
          {SORTS.map((s) => (
            <option key={s.id} value={s.id}>
              {s.label}
            </option>
          ))}
        </select>
        {allTags.length > 0 && (
          <select aria-label="Filter by tag" value={tag} onChange={(e) => setParam("tag", e.target.value)} className="rounded-chip border border-line bg-surface px-2 py-1">
            <option value="">Any tag</option>
            {allTags.map((t) => (
              <option key={t}>{t}</option>
            ))}
          </select>
        )}
      </div>

      {ready && !isLoading && ideas.length === 0 && (
        <p className="flex items-center gap-2 text-ink-soft">
          <Lightbulb size={16} />
          {tab === "open"
            ? "No open ideas. Write one down with “New idea”, or ask Claude to add_idea during a session."
            : "Nothing here."}
        </p>
      )}
      <ul className="flex flex-col gap-2">
        {ideas.map((idea) => (
          <li key={idea.id} className="flex items-start gap-3 rounded-card border border-line bg-surface px-4 py-3 max-md:flex-col max-md:gap-2">
            <button className="min-w-0 flex-1 text-left max-md:w-full" onClick={() => dialog.open(String(idea.id))}>
              <span className="flex flex-wrap items-center gap-2">
                <span className="font-medium">{idea.title}</span>
                {isQuickWin(idea) && (
                  <span className="inline-flex items-center gap-0.5 rounded-full bg-claude-soft px-1.5 text-[11px] text-claude">
                    <Zap size={10} /> quick win
                  </span>
                )}
              </span>
              {idea.problem && <span className="mt-0.5 line-clamp-3 block text-ink-soft">{idea.problem}</span>}
              <span className="mt-1.5 flex flex-wrap items-center gap-x-3 gap-y-1">
                {!slug && <span className="text-xs text-ink-soft">{projectName(idea.project_id)}</span>}
                {idea.inventor && (
                  <span
                    className={cn("text-xs text-ink-soft", !idea.inventor_access && "line-through")}
                    title={idea.inventor_access ? undefined : "This person can no longer see the project"}
                  >
                    Idea by {idea.inventor}
                  </span>
                )}
                <Pips label="Impact" value={idea.impact} />
                <Pips label="Effort" value={idea.effort} />
                {idea.tags.map((t) => (
                  <span key={t} className="rounded-full bg-surface-2 px-1.5 text-[11px] text-ink-soft">
                    {t}
                  </span>
                ))}
                {idea.task_count > 0 && (
                  <span className="text-xs text-ink-soft">
                    {idea.task_count} task{idea.task_count === 1 ? "" : "s"}
                  </span>
                )}
              </span>
            </button>
            <div className="flex shrink-0 items-center gap-1.5 max-md:self-end">
              {idea.status === "discarded" ? (
                <Button size="sm" variant="outline" onClick={() => setStatus.mutate({ id: idea.id, status: "new" })}>
                  <RotateCcw size={13} /> Restore
                </Button>
              ) : (
                <>
                  <Button size="sm" variant="ghost" onClick={() => setStatus.mutate({ id: idea.id, status: "discarded" })}>
                    <Archive size={13} /> Discard
                  </Button>
                  <Button size="sm" variant={idea.status === "promoted" ? "outline" : "primary"} onClick={() => setPromoting(idea)}>
                    <ArrowUpRight size={13} /> {idea.status === "promoted" ? "More tasks" : "Make tasks"}
                  </Button>
                </>
              )}
            </div>
          </li>
        ))}
      </ul>

      <IdeaDialog
        idea={shown}
        projects={projects}
        onClose={closeEditor}
        onPromote={(idea) => {
          closeEditor();
          setPromoting(idea);
        }}
      />
      <NewIdeaDialog
        open={creating}
        projects={projects}
        defaultProjectId={scoped?.id ?? pickedProject}
        onClose={() => setCreating(false)}
        onCreated={(idea) => {
          setCreating(false);
          setFresh(idea);
          dialog.open(String(idea.id));
        }}
      />
      <PromoteDialog idea={promoting} onClose={() => setPromoting(null)} />
    </div>
  );
}
