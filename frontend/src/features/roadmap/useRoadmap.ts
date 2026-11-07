import { keepPreviousData, useQuery } from "@tanstack/react-query";
import { api } from "@/lib/api";
import type { RoadmapFilters, Zoom } from "@/lib/types";

export const ZOOMS: { value: Zoom; label: string }[] = [
  { value: "day", label: "Days" },
  { value: "week", label: "Weeks" },
  { value: "month", label: "Months" },
  { value: "quarter", label: "Quarters" },
];
export const MONTHS = [3, 6, 12, 24];
export const DEFAULT_MONTHS = 6;

/** Zoom, window and filters as the URL holds them. */
export function readParams(params: URLSearchParams) {
  const zoom = ZOOMS.find((z) => z.value === params.get("zoom"))?.value ?? "month";
  const months = MONTHS.find((m) => String(m) === params.get("months")) ?? DEFAULT_MONTHS;
  const filters: RoadmapFilters = {
    board: params.get("board") ?? undefined,
    tag: params.get("tag") ?? undefined,
    milestone: params.get("milestone") ?? undefined,
    months: months === DEFAULT_MONTHS ? undefined : months,
  };
  return { zoom, months, filters };
}

/** The plan for the filters. The key holds every filter; SSE events refetch it (`roadmap`). */
export const useRoadmap = (project: string, filters: RoadmapFilters, enabled = true) =>
  useQuery({
    queryKey: ["roadmap", project, filters],
    queryFn: () => api.roadmap(project, filters),
    placeholderData: keepPreviousData,
    enabled,
  });
