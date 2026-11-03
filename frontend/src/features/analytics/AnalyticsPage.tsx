import { lazy, Suspense } from "react";
import { useParams, useSearchParams } from "react-router-dom";
import { useAllBoards, useProjects, useTags } from "@/lib/queries";
import type { DrillQuery, KpiFilters } from "@/lib/types";
import { cn } from "@/lib/utils";
import { DrillDown } from "./DrillDown";
import { ExportMenu, OVERVIEW_EXPORTS } from "./ExportMenu";
import { PrintHeader } from "./PrintHeader";
import { KpiTiles } from "./KpiTiles";
import { useKpis } from "./useAnalytics";
import { useState } from "react";
import { useSetSearchParam } from "@/lib/searchParams";

// ECharts is large: the tiles come up first, the charts load beside them.
const Charts = lazy(() => import("./Charts"));

const PERIODS = [7, 30, 90] as const;
const field = "rounded-chip border border-line bg-surface px-2.5 py-1.5 outline-none focus:border-accent";

/** /p/:slug/analytics, for project admins. All state is in the URL: period, board and tag. */
export function AnalyticsPage() {
  const { slug = "" } = useParams();
  const [params] = useSearchParams();
  const setParam = useSetSearchParam();
  const { data: projects } = useProjects();
  const project = projects?.find((p) => p.slug === slug);
  const { data: allBoards = [] } = useAllBoards();
  const boards = allBoards.filter((b) => b.project_id === project?.id);
  // Only the tag names: loading a board here would fetch every task of it.
  const { data: tags = [] } = useTags(project?.id);
  const [pick, setPick] = useState<(DrillQuery & { label: string }) | null>(null);

  const period = PERIODS.find((p) => String(p) === params.get("period")) ?? 30;
  const filters: KpiFilters = { period, board: params.get("board") ?? undefined, tag: params.get("tag") ?? undefined };
  const allowed = project?.my_role === "admin";
  const { data: kpis, error } = useKpis(allowed ? slug : "", filters);

  if (!project) return null;
  if (!allowed) return <p className="p-8 text-ink-soft">Analytics is for project admins.</p>;

  const set = (name: string, value: string) => {
    setParam(name, value);
    setPick(null);
  };

  return (
    <div className="relative h-full overflow-y-auto px-6 pb-10">
      <PrintHeader project={project.name} tab="Analytics" filters={filters} boardName={boards.find((b) => b.slug === filters.board)?.name} />
      <div className="mb-4 flex flex-wrap items-center gap-3 print:hidden">
        <h2 className="mr-auto text-xl font-bold">Analytics</h2>
        <div role="group" aria-label="Period" className="flex rounded-chip border border-line bg-surface p-0.5">
          {PERIODS.map((p) => (
            <button
              key={p}
              aria-pressed={p === period}
              onClick={() => set("period", p === 30 ? "" : String(p))}
              className={cn("rounded-chip px-2.5 py-1 text-xs", p === period ? "bg-ink text-bg" : "text-ink-soft hover:bg-surface-2")}
            >
              {p} days
            </button>
          ))}
        </div>
        <label className="flex items-center gap-1.5 text-xs text-ink-soft">
          Board
          <select value={filters.board ?? ""} onChange={(e) => set("board", e.target.value)} className={field}>
            <option value="">All boards</option>
            {boards.map((b) => (
              <option key={b.id} value={b.slug}>
                {b.name}
              </option>
            ))}
          </select>
        </label>
        <label className="flex items-center gap-1.5 text-xs text-ink-soft">
          Tag
          <select value={filters.tag ?? ""} onChange={(e) => set("tag", e.target.value)} className={field}>
            <option value="">Any tag</option>
            {tags.map((t) => (
              <option key={t.name} value={t.name}>
                {t.name}
              </option>
            ))}
          </select>
        </label>
        <ExportMenu project={slug} filters={filters} items={OVERVIEW_EXPORTS} />
      </div>

      {error && <p className="text-prio-urgent">Couldn't load the numbers: {String(error.message)}</p>}
      {!kpis && !error && <p className="text-ink-soft">Loading…</p>}
      {kpis && (
        <div className="flex flex-col gap-4">
          <KpiTiles kpis={kpis} onPick={setPick} />
          <DrillDown project={slug} filters={filters} pick={pick} onClose={() => setPick(null)} />
          <Suspense fallback={<p className="text-ink-soft">Loading charts…</p>}>
            <Charts kpis={kpis} onPick={setPick} />
          </Suspense>
        </div>
      )}
    </div>
  );
}
