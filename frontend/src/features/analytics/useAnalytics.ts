import { keepPreviousData, useQuery } from "@tanstack/react-query";
import { api } from "@/lib/api";
import type { DrillQuery, KpiFilters } from "@/lib/types";

/** The browser's time zone decides what a day and a week are; the API groups by it. */
export const browserTimeZone = () => Intl.DateTimeFormat().resolvedOptions().timeZone || "UTC";

/** All numbers for the filters. The key holds every filter, so each view has its own cache entry. */
export const useKpis = (project: string, filters: KpiFilters) =>
  useQuery({
    queryKey: ["analytics", project, filters],
    queryFn: () => api.kpis(project, filters, browserTimeZone()),
    placeholderData: keepPreviousData,
  });

/** The Blockers tab's numbers (TT-019): asked for only when the tab is open. */
export const useBlockers = (project: string, filters: KpiFilters) =>
  useQuery({
    queryKey: ["analytics", project, "blockers", filters],
    queryFn: () => api.blockers(project, filters, browserTimeZone()),
    placeholderData: keepPreviousData,
  });

export const useDrill = (project: string, filters: KpiFilters, query: DrillQuery | null) =>
  useQuery({
    queryKey: ["analytics-tasks", project, filters, query],
    queryFn: () => api.kpiTasks(project, filters, browserTimeZone(), query as DrillQuery),
    enabled: query !== null,
  });
