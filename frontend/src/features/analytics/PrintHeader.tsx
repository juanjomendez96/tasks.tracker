import type { KpiFilters } from "@/lib/types";

/** Only on paper: what was printed, with which filters and when (TT-022, Save as PDF). */
export function PrintHeader({ project, tab, filters, boardName }: { project: string; tab: string; filters: KpiFilters; boardName?: string }) {
  const parts = [
    `last ${filters.period} days`,
    filters.board ? `board ${boardName ?? filters.board}` : "all boards",
    filters.tag ? `tag ${filters.tag}` : "any tag",
  ];
  const day = new Date().toLocaleDateString(undefined, { year: "numeric", month: "long", day: "numeric" });
  return (
    <div data-testid="print-header" className="mb-4 hidden border-b border-line pb-2 print:block">
      <p className="text-lg font-bold">
        {project} · {tab}
      </p>
      <p className="text-sm text-ink-soft">
        {parts.join(" · ")} · printed {day}
      </p>
    </div>
  );
}
