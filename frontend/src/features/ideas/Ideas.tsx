import { Archive, ArrowUpRight, Columns3, Lightbulb, List, Plus, RotateCcw, Zap } from "lucide-react";
import { useEffect, useState } from "react";
import { useParams, useSearchParams } from "react-router-dom";
import { Button } from "@/components/ui/button";
import { useIdeaCounts, useIdeas, useProjects } from "@/lib/queries";
import type { Idea, IdeaCounts, IdeaSort } from "@/lib/types";
import { cn } from "@/lib/utils";
import { DraftMarker } from "../board/DraftParts";
import { IdeaDialog } from "./IdeaDialog";
import { IdeaNumber, IdeaPreview, Progress } from "./IdeaParts";
import { IdeasBoard } from "./IdeasBoard";
import { NewIdeaDialog } from "./NewIdeaDialog";
import { STATUSES, StatusMenu, useStatusChange } from "./status";
import { useDialogParam, useSetSearchParam } from "@/lib/searchParams";

/** The status tabs (TT-058): Open (new + exploring) is the default (D1); each shows the server's count. */
const TABS: { id: string; label: string; count: keyof IdeaCounts; empty: string }[] = [
  { id: "open", label: "Open", count: "open", empty: "No open ideas. Write one down with “New idea”, or ask Claude to add_idea during a session." },
  { id: "new", label: "New", count: "new", empty: STATUSES.new.empty },
  { id: "exploring", label: "Exploring", count: "exploring", empty: STATUSES.exploring.empty },
  { id: "promoted", label: "Turned into tasks", count: "promoted", empty: STATUSES.promoted.empty },
  { id: "discarded", label: "Discarded", count: "discarded", empty: STATUSES.discarded.empty },
  { id: "all", label: "All", count: "all", empty: "No ideas yet. Write one down with “New idea”." },
];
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
const select = "rounded-chip border border-line bg-surface px-2 py-1";
const switchButton = (on: boolean) =>
  cn("flex items-center gap-1 rounded-chip px-2.5 py-1 text-xs", on ? "bg-ink text-bg" : "text-ink-soft hover:bg-surface-2 hover:text-ink");

/** Ideas of one project (/p/:slug/ideas) or of all projects (/ideas), as a list or a board by status. */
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

  const board = params.get("view") === "board";
  const tabId = params.get("tab") ?? "open";
  const tab = TABS.find((t) => t.id === tabId) ?? TABS[0];
  const sort = (params.get("sort") ?? "newest") as IdeaSort;
  const tag = params.get("tag") ?? "";
  const inventor = params.get("inventor") ?? "";
  // Tag and inventor are filtered on the server, so the counts and the rows always agree (TT-058).
  const filters = { project: projectId, tag: tag || undefined, inventor: inventor || undefined };
  const status = board || tab.id === "all" ? undefined : tab.id;
  const { data: ideas = [], isLoading } = useIdeas({ ...filters, status, sort }, ready);
  const { data: counts } = useIdeaCounts(filters, ready);

  const wanted = Number(params.get("idea")) || null;
  const { data: all = [], isSuccess: allLoaded } = useIdeas({ project: projectId }, ready);
  const allTags = [...new Set(all.flatMap((i) => i.tags))].sort();
  const inventors = [...new Set(all.flatMap((i) => (i.inventor ? [i.inventor] : [])))].sort();
  const dialog = useDialogParam("idea");
  // An idea made a moment ago may not be in the list yet.
  const [fresh, setFresh] = useState<Idea | null>(null);
  const [creating, setCreating] = useState(false);
  const statusChange = useStatusChange();
  // ?idea=ID is the open dialog (TT-057); an idea that is not in this list (another project's, deleted,
  // hidden) opens nothing and the parameter goes.
  const shown = (wanted && (all.find((i) => i.id === wanted) ?? (fresh?.id === wanted ? fresh : null))) || null;
  useEffect(() => {
    if (wanted && allLoaded && !shown) dialog.drop();
  }, [wanted, allLoaded, shown, dialog]);
  const closeEditor = dialog.close;
  const projectOf = (id: number) => projects.find((p) => p.id === id);
  const open = (idea: Idea) => dialog.open(String(idea.id));

  return (
    <div
      className={cn(
        "relative mx-auto flex h-full w-full flex-col gap-4 overflow-y-auto px-6 pt-4 pb-12 max-md:px-3",
        board ? "max-w-none" : "max-w-6xl",
      )}
    >
      <div className="flex flex-wrap items-center gap-3">
        <h1 className="text-2xl font-bold">{slug ? "Ideas" : "All ideas"}</h1>
        {!slug && (
          <select aria-label="Project" value={pickedProject ?? ""} onChange={(e) => setParam("project", e.target.value)} className={select}>
            <option value="">All projects</option>
            {projects.map((p) => (
              <option key={p.id} value={p.id}>
                {p.name}
              </option>
            ))}
          </select>
        )}
        <div className="ml-auto flex items-center gap-1" role="group" aria-label="Layout">
          <button type="button" aria-pressed={!board} className={switchButton(!board)} onClick={() => setParam("view", "")}>
            <List size={13} /> List
          </button>
          <button type="button" aria-pressed={board} className={switchButton(board)} onClick={() => setParam("view", "board")}>
            <Columns3 size={13} /> Board
          </button>
        </div>
        <Button onClick={() => setCreating(true)} disabled={projects.length === 0}>
          <Plus size={14} /> New idea
        </Button>
      </div>

      <div className="flex flex-wrap items-center gap-2">
        {!board && (
          <div className="flex max-w-full gap-1 overflow-x-auto" role="tablist" aria-label="Idea status">
            {TABS.map((t) => (
              <button
                key={t.id}
                role="tab"
                aria-selected={tab.id === t.id}
                onClick={() => setParam("tab", t.id === "open" ? "" : t.id)}
                className={cn(
                  "flex shrink-0 items-center gap-1.5 rounded-chip px-3 py-1.5 whitespace-nowrap",
                  tab.id === t.id ? "bg-surface font-medium shadow-[0_1px_0_var(--line)]" : "text-ink-soft hover:bg-surface-2",
                )}
              >
                {t.label}{" "}
                <span className="rounded-full bg-surface-2 px-1.5 text-xs text-ink-soft tabular-nums">{counts?.[t.count] ?? "–"}</span>
                {t.id === "promoted" && !!counts?.done && <span className="text-xs text-ok">· {counts.done} done</span>}
              </button>
            ))}
          </div>
        )}
        <select
          aria-label="Sort ideas"
          value={sort}
          onChange={(e) => setParam("sort", e.target.value === "newest" ? "" : e.target.value)}
          className={cn(select, "ml-auto")}
        >
          {SORTS.map((s) => (
            <option key={s.id} value={s.id}>
              {s.label}
            </option>
          ))}
        </select>
        {allTags.length > 0 && (
          <select aria-label="Filter by tag" value={tag} onChange={(e) => setParam("tag", e.target.value)} className={select}>
            <option value="">Any tag</option>
            {allTags.map((t) => (
              <option key={t}>{t}</option>
            ))}
          </select>
        )}
        {inventors.length > 0 && (
          <select aria-label="Filter by inventor" value={inventor} onChange={(e) => setParam("inventor", e.target.value)} className={select}>
            <option value="">Any inventor</option>
            {inventors.map((name) => (
              <option key={name}>{name}</option>
            ))}
          </select>
        )}
      </div>

      {board ? (
        <IdeasBoard ideas={ideas} onOpen={open} onChange={statusChange.change} projectSlug={(i) => projectOf(i.project_id)?.slug} />
      ) : (
        <>
          {ready && !isLoading && ideas.length === 0 && (
            <p className="flex items-center gap-2 text-ink-soft">
              <Lightbulb size={16} />
              {tab.empty}
            </p>
          )}
          <ul className="flex flex-col gap-2">
            {ideas.map((idea) => (
              <li
                key={idea.id}
                className="flex items-start gap-3 rounded-card border border-line bg-surface px-4 py-3 max-md:flex-col max-md:gap-2"
              >
                <div className="shrink-0 pt-0.5 md:w-40">
                  <StatusMenu idea={idea} onChange={(s) => statusChange.change(idea, s)} />
                </div>
                <div className="flex min-w-0 flex-1 flex-col gap-1.5 max-md:w-full">
                  <button className="min-w-0 text-left" onClick={() => open(idea)}>
                    <span className="flex flex-wrap items-center gap-2">
                      <span className="font-medium">{idea.title}</span>
                      <IdeaNumber id={idea.id} />
                      <DraftMarker prefix={`idea:${idea.id}:`} />
                      {isQuickWin(idea) && (
                        <span className="inline-flex items-center gap-0.5 rounded-full bg-claude-soft px-1.5 text-[11px] text-claude">
                          <Zap size={10} /> quick win
                        </span>
                      )}
                    </span>
                    <span className="mt-0.5 block">
                      <IdeaPreview text={idea.problem} />
                    </span>
                    <span className="mt-1.5 flex flex-wrap items-center gap-x-3 gap-y-1">
                      {!slug && <span className="text-xs text-ink-soft">{projectOf(idea.project_id)?.name}</span>}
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
                    </span>
                  </button>
                  {idea.task_count > 0 && projectOf(idea.project_id) && (
                    <Progress idea={idea} projectSlug={projectOf(idea.project_id)!.slug} />
                  )}
                </div>
                <div className="flex shrink-0 items-center gap-1.5 max-md:self-end">
                  {idea.status === "discarded" ? (
                    <Button size="sm" variant="outline" onClick={() => statusChange.change(idea, "new")}>
                      <RotateCcw size={13} /> Restore
                    </Button>
                  ) : (
                    <>
                      <Button size="sm" variant="ghost" onClick={() => statusChange.change(idea, "discarded")}>
                        <Archive size={13} /> Discard
                      </Button>
                      <Button
                        size="sm"
                        variant={idea.status === "promoted" ? "outline" : "primary"}
                        onClick={() => statusChange.promote(idea)}
                      >
                        <ArrowUpRight size={13} /> {idea.status === "promoted" ? "More tasks" : "Make tasks"}
                      </Button>
                    </>
                  )}
                </div>
              </li>
            ))}
          </ul>
        </>
      )}

      <IdeaDialog
        idea={shown}
        projects={projects}
        onClose={closeEditor}
        onPromote={(idea) => {
          closeEditor();
          statusChange.promote(idea);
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
      {statusChange.dialogs}
    </div>
  );
}
