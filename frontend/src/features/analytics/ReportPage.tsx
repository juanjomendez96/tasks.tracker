import { useQuery } from "@tanstack/react-query";
import { ArrowLeft, Printer } from "lucide-react";
import { lazy, Suspense } from "react";
import { Link, useParams } from "react-router-dom";
import { Button } from "@/components/ui/button";
import { api } from "@/lib/api";
import { useProjects } from "@/lib/queries";
import type { KpiFilters } from "@/lib/types";
import { DatesTab } from "./DatesTab";
import { KpiTiles } from "./KpiTiles";
import { PrintHeader } from "./PrintHeader";

const Charts = lazy(() => import("./Charts"));
const none = () => {};

/**
 * /p/:slug/analytics/reports/:runId (TT-023): one run of a scheduled report, drawn from its stored
 * snapshot only (never live data), in the layout of its tab and ready for Print / Save as PDF.
 */
export function ReportPage() {
  const { slug = "", runId = "" } = useParams();
  const { data: projects } = useProjects();
  const project = projects?.find((p) => p.slug === slug);
  const allowed = project?.my_role === "admin";
  const { data: run, error } = useQuery({
    queryKey: ["reports", slug, "run", runId],
    queryFn: () => api.reportRun(slug, Number(runId)),
    enabled: allowed,
  });

  if (!project) return null;
  if (!allowed) return <p className="p-8 text-ink-soft">Reports are for project admins.</p>;
  if (error) return <p className="p-8 text-prio-urgent">Couldn't load this report: {String(error.message)}</p>;
  if (!run) return <p className="p-8 text-ink-soft">Loading…</p>;
  const snap = run.snapshot;
  const filters: KpiFilters = snap
    ? { period: snap.filters.period, board: snap.filters.board ?? undefined, tag: snap.filters.tag ?? undefined }
    : { period: 30 };
  const made = new Date(run.made_at).toLocaleString(undefined, { dateStyle: "long", timeStyle: "short" });

  return (
    <div className="relative h-full overflow-y-auto px-6 pb-10">
      <PrintHeader project={project.name} tab={`Report: ${run.schedule_name}`} filters={filters} />
      <div className="mb-4 flex flex-wrap items-center gap-3 print:hidden">
        <Link to={`/p/${slug}/analytics?tab=reports`} className="flex items-center gap-1 text-sm text-ink-soft hover:text-ink">
          <ArrowLeft size={14} /> Reports
        </Link>
        <Button variant="outline" size="sm" className="ml-auto" onClick={() => window.print()}>
          <Printer size={14} /> Print / Save as PDF
        </Button>
      </div>
      <h2 className="text-xl font-bold">{run.schedule_name}</h2>
      <p className="mb-4 text-sm text-ink-soft">
        Made {made}
        {run.status === "late" && " (late: the server was down at its time)"} · numbers as they were then · last {filters.period} days
        {filters.board ? ` · board ${filters.board}` : " · all boards"}
        {filters.tag ? ` · tag ${filters.tag}` : ""}
      </p>
      {!snap ? (
        <p className="text-prio-urgent">This run failed: {run.reason}</p>
      ) : snap.tab === "dates" ? (
        <DatesTab kpis={snap.kpis} onPick={none} />
      ) : (
        <div className="flex flex-col gap-4">
          <KpiTiles kpis={snap.kpis} onPick={none} />
          <Suspense fallback={<p className="text-ink-soft">Loading charts…</p>}>
            <Charts kpis={snap.kpis} onPick={none} />
          </Suspense>
        </div>
      )}
    </div>
  );
}
