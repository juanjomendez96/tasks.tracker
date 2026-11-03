import { lazy, Suspense, useEffect } from "react";
import { useParams, useSearchParams } from "react-router-dom";
import { useMilestones, useProjects } from "@/lib/queries";
import { readParams, useRoadmap } from "./useRoadmap";

// ECharts is large: the page is its own chunk, fetched in idle time once an admin opens a project
// (`usePreloadRoadmap`) or, at the latest, when the roadmap is opened.
const loadPage = () => import("./RoadmapPage");
const RoadmapPage = lazy(() => loadPage().then((m) => ({ default: m.RoadmapPage })));

/** Fetch the roadmap's code while the browser is idle, so opening the tab does not wait for it. */
export function usePreloadRoadmap(enabled: boolean) {
  useEffect(() => {
    if (!enabled) return;
    // Safari has no requestIdleCallback: fall back to a short delay after the first paint.
    if (!("requestIdleCallback" in window)) {
      const timer = setTimeout(() => void loadPage(), 1500);
      return () => clearTimeout(timer);
    }
    const id = requestIdleCallback(() => void loadPage(), { timeout: 3000 });
    return () => cancelIdleCallback(id);
  }, [enabled]);
}

/** Asks for the roadmap's data while the page's code is still loading, so the two overlap. */
export function RoadmapRoute() {
  const { slug = "" } = useParams();
  const [params] = useSearchParams();
  const { data: projects } = useProjects();
  const project = projects?.find((p) => p.slug === slug);
  const allowed = project?.my_role === "admin";
  useRoadmap(slug, readParams(params).filters, allowed);
  useMilestones(project?.id ?? 0, allowed);
  return (
    <Suspense fallback={<p className="p-8 text-ink-soft">Loading…</p>}>
      <RoadmapPage />
    </Suspense>
  );
}
