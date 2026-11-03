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
  if (query.group !== undefined) params.set("group", query.group);
  if (query.days !== undefined) params.set("days", String(query.days));
  if (query.bucket) params.set("bucket", query.bucket);
  if (query.milestone !== undefined) params.set("milestone", String(query.milestone));
  if (query.review !== undefined) params.set("review", String(query.review));
  if (query.target) params.set("target", query.target);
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
  { label: "Tasks in progress", query: { kpi: "in_progress" } },
  { label: "Tasks with subtasks", query: { kpi: "parents" } },
  { label: "Parents with every subtask done", query: { kpi: "subtasks_done" } },
  { label: "Ready to close", query: { kpi: "ready_to_close" } },
];

/** The Dates tab's lists (TT-017). */
export const DATES_EXPORTS: ExportItem[] = [
  { label: "Finished on time", query: { kpi: "on_time" } },
  { label: "Finished late", query: { kpi: "late" } },
  { label: "Due in the next 7 days", query: { kpi: "due_soon", days: 7 } },
  { label: "Due in the next 14 days", query: { kpi: "due_soon", days: 14 } },
  { label: "Overdue 1–7 days", query: { kpi: "overdue_age", bucket: "1-7" } },
  { label: "Overdue 8–30 days", query: { kpi: "overdue_age", bucket: "8-30" } },
  { label: "Overdue 31+ days", query: { kpi: "overdue_age", bucket: "31+" } },
  { label: "Open tasks without a due date", query: { kpi: "no_due" } },
  { label: "Planned against actual days", query: { kpi: "planned" } },
  { label: "Forecast: open tasks left", query: { kpi: "forecast_remaining" } },
  { label: "Forecast: done in the last 42 days", query: { kpi: "forecast_history" } },
];

/** The Flow tab's lists (TT-018). "Reviewed" uses the review column picked on the page. */
export const FLOW_EXPORTS: ExportItem[] = [
  { label: "Reviewed", query: { kpi: "reviewed" } },
  { label: "Moves back to an earlier column", query: { kpi: "sent_back" } },
  { label: "Open tasks 0–7 days old", query: { kpi: "age", bucket: "0-7" } },
  { label: "Open tasks 8–30 days old", query: { kpi: "age", bucket: "8-30" } },
  { label: "Open tasks 31–90 days old", query: { kpi: "age", bucket: "31-90" } },
  { label: "Open tasks over 90 days old", query: { kpi: "age", bucket: "90+" } },
];

/** The Blockers tab's lists (TT-019); a CSV's days column is the days blocked. */
export const BLOCKERS_EXPORTS: ExportItem[] = [
  { label: "Finished tasks that were blocked", query: { kpi: "blocked_time" } },
  { label: "Open tasks that block others", query: { kpi: "top_blockers" } },
];
