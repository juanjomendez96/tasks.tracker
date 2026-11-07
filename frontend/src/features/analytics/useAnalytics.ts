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
    enabled: !!project, // "" for non-admins: no request (`/projects//analytics` is refused, TT-053)
  });

/** The Flow tab's numbers (TT-018); loaded only when the tab is open. */
export const useFlow = (project: string, filters: KpiFilters, review: number | undefined) =>
  useQuery({
    queryKey: ["analytics-flow", project, filters, review],
    queryFn: () => api.flow(project, filters, browserTimeZone(), review),
    placeholderData: keepPreviousData,
  });

/** The forecast card (TT-021): the target and the "how many by" date come from the URL. */
export const useForecast = (project: string, f: { board?: string; tag?: string }, target?: string, by?: string) =>
  useQuery({
    queryKey: ["analytics-forecast", project, f.board, f.tag, target, by],
    queryFn: () => api.forecast(project, f, browserTimeZone(), target, by),
    enabled: project !== "",
    placeholderData: keepPreviousData,
  });

/** The 85 % date of every milestone; the filters do not apply to milestones. */
export const useMilestoneForecasts = (project: string) =>
  useQuery({
    queryKey: ["analytics-forecast-milestones", project],
    queryFn: () => api.milestoneForecasts(project, browserTimeZone()),
    enabled: project !== "",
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

/** The Blockers tab's numbers (TT-019): asked for only when the tab is open. */
export const useBlockers = (project: string, filters: KpiFilters) =>
  useQuery({
    queryKey: ["analytics", project, "blockers", filters],
    queryFn: () => api.blockers(project, filters, browserTimeZone()),
    placeholderData: keepPreviousData,
  });
