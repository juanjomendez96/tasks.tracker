---
title: "features/roadmap"
summary: "The Roadmap page: a timeline drawn as one ECharts custom series, the rail of rows, the unscheduled and idea panels, and the milestones editor."
type: "module"
tags: ["module", "frontend", "feature"]
aliases: ["ui-roadmap", "roadmap UI"]
related: ["[[features/roadmap]]", "[[architecture]]"]
source: ["frontend/src/features/roadmap"]
updated: 2026-11-14
---

# frontend/src/features/roadmap

[Source](../../frontend/src/features/roadmap) · 8 files

## Responsibility

The Roadmap page: a timeline drawn as one ECharts custom series, the rail of rows, the unscheduled and idea panels, and the milestones editor.

The header keeps the active period label beside the rail at the viewport's left edge and nudges later labels only enough to avoid overlap. The redraw loop updates those positions directly, so scrolling does not rerender the full timeline.

## Files

| File | What it holds |
|---|---|
| [`Milestones.tsx`](../../frontend/src/features/roadmap/Milestones.tsx) | Exports `Milestones`. |
| [`Panels.tsx`](../../frontend/src/features/roadmap/Panels.tsx) | Exports `DRAG_TYPE`, `Panels`. |
| [`RoadmapPage.tsx`](../../frontend/src/features/roadmap/RoadmapPage.tsx) | Exports `RoadmapPage`. |
| [`RoadmapRoute.tsx`](../../frontend/src/features/roadmap/RoadmapRoute.tsx) | Exports `usePreloadRoadmap`, `RoadmapRoute`. |
| [`Timeline.tsx`](../../frontend/src/features/roadmap/Timeline.tsx) | Exports `Reschedule`, `Timeline`. |
| [`chartOption.ts`](../../frontend/src/features/roadmap/chartOption.ts) | Exports `Frame`, `optionFor`. |
| [`model.ts`](../../frontend/src/features/roadmap/model.ts) | Exports `ROW`, `RAIL`, `RAIL_PHONE`, `BAR_H`, `EDGE`, `PX_PER_DAY`, `dayOf` and 26 more. |
| [`useRoadmap.ts`](../../frontend/src/features/roadmap/useRoadmap.ts) | Exports `ZOOMS`, `readParams`, `useRoadmap`. |

## Data and live updates

Server data goes through TanStack Query. Hooks and calls used here: `useAllBoards`, `useBoardView`, `useDialogParam`, `useInvalidating`, `useMilestones`, `usePhone`, `usePreloadRoadmap`, `useProjects`, `useRoadmap`, `useSetSearchParam`, `useTags`, `coord`, `createMilestone`, `deleteMilestone`, `roadmap`, `updateMilestone`, `updateTask`. Changes made elsewhere arrive over SSE and invalidate those queries (`src/lib/sse.ts`), so the page redraws without a reload.

## Permissions

The UI only reads the answers: what a person may do comes from the server (`my_role`, `access`, `refused` and similar fields), and every action is checked again in the services. A control is hidden or disabled for convenience, never as the rule.

## Tests

- [`e2e/tests/roadmap.spec.ts`](../../e2e/tests/roadmap.spec.ts)
- [`e2e/tests/roadmap-days.spec.ts`](../../e2e/tests/roadmap-days.spec.ts)
- [`e2e/tests/roadmap-fill.spec.ts`](../../e2e/tests/roadmap-fill.spec.ts)
- [`e2e/tests/roadmap-model.spec.ts`](../../e2e/tests/roadmap-model.spec.ts)
- [`e2e/tests/roadmap-order.spec.ts`](../../e2e/tests/roadmap-order.spec.ts)
- [`e2e/tests/roadmap-range.spec.ts`](../../e2e/tests/roadmap-range.spec.ts)
- [`e2e/tests/roadmap-status.spec.ts`](../../e2e/tests/roadmap-status.spec.ts)
- [`e2e/tests/milestone-filter.spec.ts`](../../e2e/tests/milestone-filter.spec.ts)
- [`e2e/tests/phone/roadmap-range.spec.ts`](../../e2e/tests/phone/roadmap-range.spec.ts)

## See also

- Feature guide: [roadmap](../features/roadmap.md)
- [Architecture](../architecture.md)
