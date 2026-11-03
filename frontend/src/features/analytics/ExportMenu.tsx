import { Download, Printer } from "lucide-react";
import { useRef } from "react";
import type { DrillQuery, KpiFilters } from "@/lib/types";
import { browserTimeZone } from "./useAnalytics";

/** What one "Download CSV" entry exports: an export `kind` (a drill-down KPI) and its extra query. */
export type ExportItem = { label: string; query: DrillQuery };

/**
 * The CSV of one list, served by the API from the same functions as the drill-down (TT-022), so a file
 * always holds the rows the page lists. A plain link: the session cookie goes with it.
 */
export function exportUrl(project: string, filters: KpiFilters, query: DrillQuery) {
  const params = new URLSearchParams({ kind: query.kpi, period: String(filters.period), tz: browserTimeZone() });
  if (filters.board) params.set("board", filters.board);
  if (filters.tag) params.set("tag", filters.tag);
  if (query.week) params.set("week", query.week);
  if (query.column !== undefined) params.set("column", String(query.column));
  if (query.actor) params.set("actor", query.actor);
  return `/api/projects/${encodeURIComponent(project)}/analytics/export.csv?${params}`;
}

/**
 * Export control of an Analytics tab: one "Download CSV" per list or table it shows, and the browser's
 * print dialog for a PDF (TT-016 D6). Every tab adds one with its own items.
 */
export function ExportMenu({ project, filters, items }: { project: string; filters: KpiFilters; items: ExportItem[] }) {
  const menu = useRef<HTMLDetailsElement>(null);
  const close = () => menu.current?.removeAttribute("open");
  return (
    <details
      ref={menu}
      className="group relative print:hidden"
      onKeyDown={(e) => e.key === "Escape" && close()}
      onBlur={(e) => !e.currentTarget.contains(e.relatedTarget) && close()}
    >
      <summary className="flex cursor-pointer list-none items-center gap-1.5 rounded-chip border border-line bg-surface px-2.5 py-1.5 text-xs text-ink-soft hover:text-ink [&::-webkit-details-marker]:hidden">
        <Download size={13} /> Export
      </summary>
      <div
        role="menu"
        aria-label="Export"
        className="absolute right-0 z-20 mt-1 flex w-64 animate-fade-in flex-col rounded-card border border-line bg-surface p-1 text-sm shadow-lg"
      >
        {items.map((item) => (
          <a
            key={item.label}
            role="menuitem"
            href={exportUrl(project, filters, item.query)}
            download
            onClick={close}
            className="flex items-center gap-2 rounded-chip px-2.5 py-1.5 hover:bg-surface-2"
          >
            <Download size={13} className="shrink-0 text-ink-soft" />
            <span>
              Download CSV: <span className="font-medium">{item.label}</span>
            </span>
          </a>
        ))}
        <button
          type="button"
          role="menuitem"
          onClick={() => {
            close();
            window.print();
          }}
          className="flex items-center gap-2 rounded-chip border-t border-line px-2.5 py-1.5 text-left hover:bg-surface-2"
        >
          <Printer size={13} className="shrink-0 text-ink-soft" /> Print / Save as PDF
        </button>
      </div>
    </details>
  );
}

/** The lists behind the Overview's numbers, in the order of the tiles. */
export const OVERVIEW_EXPORTS: ExportItem[] = [
  { label: "Tasks done", query: { kpi: "throughput" } },
  { label: "Tasks created", query: { kpi: "created" } },
  { label: "Lead time", query: { kpi: "lead_time" } },
  { label: "Cycle time", query: { kpi: "cycle_time" } },
  { label: "Open tasks", query: { kpi: "wip" } },
  { label: "Blocked tasks", query: { kpi: "blocked" } },
  { label: "Overdue tasks", query: { kpi: "overdue" } },
  { label: "Oldest open tasks", query: { kpi: "oldest_open" } },
  { label: "Activity", query: { kpi: "activity" } },
  { label: "Tasks from ideas", query: { kpi: "ideas" } },
];
