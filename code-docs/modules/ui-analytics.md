---
title: "features/analytics"
summary: "The Analytics page and its tabs (Overview, Dates, Flow, Blockers, People, Reports), the KPI tiles, the ECharts wrapper, drill-down lists, the CSV export menu, the forecast and the print and report pages."
type: "module"
tags: ["module", "frontend", "feature"]
aliases: ["ui-analytics", "analytics UI"]
related: ["[[features/analytics]]", "[[architecture]]"]
source: ["frontend/src/features/analytics"]
updated: 2026-11-14
---

# frontend/src/features/analytics

[Source](../../frontend/src/features/analytics) · 17 files

## Responsibility

The Analytics page and its tabs (Overview, Dates, Flow, Blockers, People, Reports), the KPI tiles, the ECharts wrapper, drill-down lists, the CSV export menu, the forecast and the print and report pages. Every number opens the list behind it.

## Files

| File | What it holds |
|---|---|
| [`AnalyticsPage.tsx`](../../frontend/src/features/analytics/AnalyticsPage.tsx) | Exports `TabProps`, `AnalyticsPage`. |
| [`BlockersTab.tsx`](../../frontend/src/features/analytics/BlockersTab.tsx) | Exports `BlockersTab`. |
| [`BoardTable.tsx`](../../frontend/src/features/analytics/BoardTable.tsx) | Exports `BoardTable`, `SubtaskCard`. |
| [`Chart.tsx`](../../frontend/src/features/analytics/Chart.tsx) | Exports `Palette`, `ChartInstance`, `PointClick`, `Chart`. |
| [`Charts.tsx`](../../frontend/src/features/analytics/Charts.tsx) | Exports `Pick`, `Charts`. |
| [`DatesTab.tsx`](../../frontend/src/features/analytics/DatesTab.tsx) | Exports `DatesTab`. |
| [`DrillDown.tsx`](../../frontend/src/features/analytics/DrillDown.tsx) | Exports `RowDialog`, `DrillDown`. |
| [`ExportMenu.tsx`](../../frontend/src/features/analytics/ExportMenu.tsx) | Exports `ExportItem`, `exportUrl`, `ExportMenu`, `OVERVIEW_EXPORTS`, `DATES_EXPORTS`, `FLOW_EXPORTS`, `BLOCKERS_EXPORTS`. |
| [`FlowTab.tsx`](../../frontend/src/features/analytics/FlowTab.tsx) | Exports `FlowTab`. |
| [`Forecast.tsx`](../../frontend/src/features/analytics/Forecast.tsx) | Exports `forecastDate`, `Forecast`. |
| [`KpiTiles.tsx`](../../frontend/src/features/analytics/KpiTiles.tsx) | Exports `days`, `percent`, `Tile`, `KpiTiles`. |
| [`PeopleTab.tsx`](../../frontend/src/features/analytics/PeopleTab.tsx) | Exports `PeopleTab`. |
| [`PrintHeader.tsx`](../../frontend/src/features/analytics/PrintHeader.tsx) | Exports `PrintHeader`. |
| [`ReportPage.tsx`](../../frontend/src/features/analytics/ReportPage.tsx) | Exports `ReportPage`. |
| [`ReportsTab.tsx`](../../frontend/src/features/analytics/ReportsTab.tsx) | Exports `cadence`, `ReportsTab`. |
| [`echarts.ts`](../../frontend/src/features/analytics/echarts.ts) | Internal helpers of this folder. |
| [`useAnalytics.ts`](../../frontend/src/features/analytics/useAnalytics.ts) | Exports `browserTimeZone`, `useKpis`, `useFlow`, `useForecast`, `useMilestoneForecasts`, `usePeople`, `useDrill` and 1 more. |

## Data and live updates

Server data goes through TanStack Query. Hooks and calls used here: `useAllBoards`, `useBlockers`, `useBoardView`, `useDialogParam`, `useDrill`, `useFlow`, `useForecast`, `useInvalidating`, `useKpis`, `useMilestoneForecasts`, `usePeople`, `useProjects`, `useSetSearchParam`, `useTags`, `blockers`, `createReportSchedule`, `deleteReportSchedule`, `flow`, `forecast`, `kpiTasks`, `kpis`, `milestoneForecasts`, `people`, `reportRun`, `reportRuns`. Changes made elsewhere arrive over SSE and invalidate those queries (`src/lib/sse.ts`), so the page redraws without a reload.

## Permissions

The UI only reads the answers: what a person may do comes from the server (`my_role`, `access`, `refused` and similar fields), and every action is checked again in the services. A control is hidden or disabled for convenience, never as the rule.

## Tests

- [`e2e/tests/analytics.spec.ts`](../../e2e/tests/analytics.spec.ts)
- [`e2e/tests/analytics-blockers.spec.ts`](../../e2e/tests/analytics-blockers.spec.ts)
- [`e2e/tests/analytics-boards.spec.ts`](../../e2e/tests/analytics-boards.spec.ts)
- [`e2e/tests/analytics-dates.spec.ts`](../../e2e/tests/analytics-dates.spec.ts)
- [`e2e/tests/analytics-export.spec.ts`](../../e2e/tests/analytics-export.spec.ts)
- [`e2e/tests/analytics-flow.spec.ts`](../../e2e/tests/analytics-flow.spec.ts)
- [`e2e/tests/analytics-forecast.spec.ts`](../../e2e/tests/analytics-forecast.spec.ts)
- [`e2e/tests/analytics-people.spec.ts`](../../e2e/tests/analytics-people.spec.ts)
- [`e2e/tests/analytics-reports.spec.ts`](../../e2e/tests/analytics-reports.spec.ts)

## See also

- Feature guide: [analytics](../features/analytics.md)
- [Architecture](../architecture.md)
