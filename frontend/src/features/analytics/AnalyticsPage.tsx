import { lazy, Suspense, type ReactNode } from "react";
import { useParams, useSearchParams } from "react-router-dom";
import { useAllBoards, useProjects, useTags } from "@/lib/queries";
import { useSetSearchParam } from "@/lib/searchParams";
import type { DrillQuery, KpiFilters, Kpis } from "@/lib/types";
import { cn } from "@/lib/utils";
import { BoardTable, SubtaskCard } from "./BoardTable";
import { DatesTab } from "./DatesTab";
import { DrillDown } from "./DrillDown";
import { DATES_EXPORTS, ExportMenu, BLOCKERS_EXPORTS, type ExportItem, FLOW_EXPORTS, OVERVIEW_EXPORTS } from "./ExportMenu";
import { PrintHeader } from "./PrintHeader";
import { Forecast } from "./Forecast";
import { ReportsTab } from "./ReportsTab";
import { KpiTiles } from "./KpiTiles";
import { useKpis } from "./useAnalytics";

// ECharts is large: the tiles come up first, the charts load beside them.
const Charts = lazy(() => import("./Charts"));
const FlowTab = lazy(() => import("./FlowTab"));
const BlockersTab = lazy(() => import("./BlockersTab"));
const PeopleTab = lazy(() => import("./PeopleTab"));

type Pick = DrillQuery & { label: string };

/** The list in `?drill=`; anything that is not a list query means no list. */
function readPick(value: string | null): Pick | null {
  try {
    const pick: unknown = JSON.parse(value ?? "null");
    if (!pick || typeof pick !== "object") return null;
    const { kpi, label } = pick as Record<string, unknown>;
    return typeof kpi === "string" && typeof label === "string" ? (pick as Pick) : null;
  } catch {
    return null;
  }
}
/** What every tab gets: the numbers, a way to open a list, and the list itself to place where it reads best. */
export interface TabProps {
  project: string;
  filters: KpiFilters;
  kpis: Kpis;
  onPick: (pick: Pick) => void;
  drill: ReactNode;
  /** Narrow the page to one board (TT-020: a row of the board table). */
  onBoard: (slug: string) => void;
}

/** The tabs of the page, in order. A new tab is one entry here; its id is the `tab=` value. */
const TABS: { id: string; label: string; exports: ExportItem[]; render: (p: TabProps) => ReactNode }[] = [
  {
    id: "overview",
    label: "Overview",
    exports: OVERVIEW_EXPORTS,
    render: ({ kpis, onPick, drill, onBoard }) => (
      <>
        <KpiTiles kpis={kpis} onPick={onPick} />
        {drill}
        <BoardTable kpis={kpis} onPick={onPick} onBoard={onBoard} />
        <SubtaskCard kpis={kpis} onPick={onPick} />
        <Suspense fallback={<p className="text-ink-soft">Loading charts…</p>}>
          <Charts kpis={kpis} onPick={onPick} />
        </Suspense>
      </>
    ),
  },
  {
    id: "dates",
    label: "Dates",
    exports: DATES_EXPORTS,
    render: ({ kpis, onPick, drill }) => (
      <>
        <DatesTab kpis={kpis} onPick={onPick} />
        <Forecast kpis={kpis} onPick={onPick} />
        {drill}
      </>
    ),
  },
  {
    id: "flow",
    label: "Flow",
    exports: FLOW_EXPORTS,
    render: (props) => (
      <Suspense fallback={<p className="text-ink-soft">Loading…</p>}>
        <FlowTab {...props} />
      </Suspense>
    ),
  },
  {
    id: "blockers",
    label: "Blockers",
    exports: BLOCKERS_EXPORTS,
    render: (props) => (
      <Suspense fallback={<p className="text-ink-soft">Loading…</p>}>
        <BlockersTab {...props} />
      </Suspense>
    ),
  },
  {
    // Scheduled reports (TT-023): reads its project and filters from the URL itself.
    id: "reports",
    label: "Reports",
    exports: [],
    render: () => <ReportsFromUrl />,
  },
];

function ReportsFromUrl() {
  const [params] = useSearchParams();
  const period = PERIODS.find((p) => String(p) === params.get("period")) ?? 30;
  return <ReportsTab filters={{ period, board: params.get("board") ?? undefined, tag: params.get("tag") ?? undefined }} />;
}

/** The People tab (TT-024): project admins only (TT-036); it fetches its own numbers, not `kpis`. */
const PEOPLE = { id: "people", label: "People" };

const PERIODS = [7, 30, 90, 180, 365] as const;
const field = "rounded-chip border border-line bg-surface px-2.5 py-1.5 outline-none focus:border-accent";

/** /p/:slug/analytics, for project admins. All state is in the URL: tab, period, board and tag. */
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
  // The open list lives in the URL (TT-057): its query and label as JSON.
  const pick = readPick(params.get("drill"));
  const setPick = (next: Pick | null) => {
    setParam("task", "");
    setParam("drill", next ? JSON.stringify(next) : "");
  };
  // The Flow tab's picked review column (TT-018) goes with its "Reviewed" export, and
  const review = Number(params.get("review")) || undefined;
  // the Dates tab's forecast target (TT-021) with its forecast exports.
  const target = params.get("forecast") || undefined;
  const withPage = (i: ExportItem) =>
    i.query.kpi === "reviewed"
      ? { ...i, query: { ...i.query, review } }
      : i.query.kpi.startsWith("forecast_")
        ? { ...i, query: { ...i.query, target } }
        : i;
  const admin = project?.my_role === "admin";
  // Analytics is for project admins only (TT-036); People also needs the project's setting on.
  const peopleOn = admin && project?.settings.people_metrics !== false && !project?.personal; // TT-041
  const tabs: { id: string; label: string }[] = [...(admin ? TABS : []), ...(peopleOn ? [PEOPLE] : [])];
  const tab = tabs.find((t) => t.id === params.get("tab")) ?? tabs[0];

  const period = PERIODS.find((p) => String(p) === params.get("period")) ?? 30;
  const filters: KpiFilters = { period, board: params.get("board") ?? undefined, tag: params.get("tag") ?? undefined };
  const { data: kpis, error } = useKpis(admin ? slug : "", filters);

  if (!project) return null;
  if (!tab) return <p className="p-8 text-ink-soft">Analytics is for project admins.</p>;
  const drill = <DrillDown project={slug} filters={filters} pick={pick} onClose={() => setPick(null)} />;
  const full = TABS.find((t) => t.id === tab.id);

  const set = (name: string, value: string) => {
    setParam(name, value);
    if (pick) setPick(null);
  };

  return (
    <div className="relative h-full overflow-y-auto px-6 pb-10 max-md:px-3">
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
        {/* People (TT-024) has no CSV: per-person lists are personal data, kept on the page. */}
        {full && <ExportMenu project={slug} filters={filters} items={full.exports.map(withPage)} />}
      </div>

      {/* On a phone the row scrolls in its own box, not the page (TT-052). */}
      <div role="tablist" aria-label="Analytics views" className="mb-4 flex gap-1 border-b border-line max-md:overflow-x-auto">
        {tabs.map((t) => (
          <button
            key={t.id}
            role="tab"
            id={`analytics-tab-${t.id}`}
            aria-selected={t.id === tab.id}
            aria-controls={`analytics-panel-${t.id}`}
            onClick={() => set("tab", t.id === tabs[0].id ? "" : t.id)}
            className={cn(
              "-mb-px shrink-0 border-b-2 px-3 py-1.5 text-sm whitespace-nowrap max-md:mb-0",
              t.id === tab.id ? "border-accent font-semibold text-ink" : "border-transparent text-ink-soft hover:text-ink",
            )}
          >
            {t.label}
          </button>
        ))}
      </div>

      {full && error && <p className="text-prio-urgent">Couldn't load the numbers: {String(error.message)}</p>}
      {full && !kpis && !error && <p className="text-ink-soft">Loading…</p>}
      {(kpis || !full) && (
        <div role="tabpanel" id={`analytics-panel-${tab.id}`} aria-labelledby={`analytics-tab-${tab.id}`} className="flex flex-col gap-4">
          {full && kpis ? (
            full.render({ project: slug, filters, kpis, onPick: setPick, drill, onBoard: (board) => set("board", board) })
          ) : (
            <Suspense fallback={<p className="text-ink-soft">Loading…</p>}>
              <PeopleTab project={slug} filters={filters} onPick={setPick} drill={drill} />
            </Suspense>
          )}
        </div>
      )}
    </div>
  );
}
