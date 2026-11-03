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

/** The Flow tab's numbers (TT-018); loaded only when the tab is open. */
export const useFlow = (project: string, filters: KpiFilters, review: number | undefined) =>
  useQuery({
    queryKey: ["analytics-flow", project, filters, review],
    queryFn: () => api.flow(project, filters, browserTimeZone(), review),
    placeholderData: keepPreviousData,
  });

/** The People tab's rows (TT-024): everyone for project admins, otherwise only the caller. */
export const usePeople = (project: string, filters: KpiFilters, review: number | undefined, enabled: boolean) =>
  useQuery({
    queryKey: ["people", project, filters, review],
    queryFn: () => api.people(project, filters, browserTimeZone(), review),
    placeholderData: keepPreviousData,
    enabled,
  });

export const useDrill = (project: string, filters: KpiFilters, query: DrillQuery | null) =>
  useQuery({
    queryKey: ["analytics-tasks", project, filters, query],
    queryFn: () => api.kpiTasks(project, filters, browserTimeZone(), query as DrillQuery),
    enabled: query !== null,
  });
