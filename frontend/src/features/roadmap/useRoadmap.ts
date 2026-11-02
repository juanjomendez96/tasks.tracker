import { keepPreviousData, useQuery } from "@tanstack/react-query";
import { api } from "@/lib/api";
import type { RoadmapFilters } from "@/lib/types";

/** The plan for the filters. The key holds every filter; SSE events refetch it (`roadmap`). */
export const useRoadmap = (project: string, filters: RoadmapFilters, enabled = true) =>
  useQuery({
    queryKey: ["roadmap", project, filters],
    queryFn: () => api.roadmap(project, filters),
    placeholderData: keepPreviousData,
    enabled,
  });
