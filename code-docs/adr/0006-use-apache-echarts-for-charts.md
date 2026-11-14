---
title: "ADR-0006: Use Apache ECharts for charts"
summary: "We will use Apache ECharts at the exact version 6.1.0 (\"echarts\": \"6.1.0\" in frontend/package.json, no range). The version was released on 2026-05-19, more than two weeks before this change."
type: "adr"
status: "Proposed"
tags: ["adr", "decision"]
aliases: ["ADR-0006", "TT-009"]
related: []
updated: 2026-11-03
---

# ADR-0006: Use Apache ECharts for charts

- **Status:** Proposed
- **Date:** 2026-11-03
- **Change:** TT-009
- **Requirements:** REQ-TT-009-15, REQ-TT-009-19
- **Risks:** RISK-TT-009-06, RISK-TT-009-07
- **Software items:** Frontend (`features/analytics`), class A (Tasks Tracker is not a medical device; see `docs/samd/config.md`)
- **Supersedes:** N/A

_Save as `docs/adr/<NNNN>-<slug>.md`. Once Accepted, never edit this file except to set the status to
`Superseded by ADR-NNNN` or `Deprecated`; record a changed decision in a new ADR._

## Context
The Analytics page (TT-009) draws six charts: throughput, created vs completed, lead and cycle time,
work in progress with column limit marks, Claude's share and the ideas funnel. The charts need line,
bar and pie shapes, a legend and tooltips, a mark for each column's WIP limit, and one switch that turns
off all animation when the system asks for reduced motion (CLAUDE.md motion rule, REQ-TT-009-15).

The frontend has no chart library today. Every chart is third-party code that ships to the browser, so
its version, licence and size have to be recorded (SOUP, RISK-TT-009-07). The charts load only on the
Analytics page, so the rest of the app does not pay for them.

## Decision
We will use Apache ECharts at the exact version `6.1.0` (`"echarts": "6.1.0"` in `frontend/package.json`,
no range). The version was released on 2026-05-19, more than two weeks before this change.

We will import only the modules the page uses (tree-shaking): `echarts/core` for the entry point and
registration, `LineChart`, `BarChart` and `PieChart` from `echarts/charts`, `GridComponent`,
`TooltipComponent` and `LegendComponent` from `echarts/components`, and `CanvasRenderer` from
`echarts/renderers`. The only file that imports from ECharts is `frontend/src/features/analytics/echarts.ts`.
The bare `echarts` entry point is never imported. `tests/test_echarts_soup.py` checks the pin, the release
age and the import rule on every test run.

We will keep ECharts in its own lazy chunk, loaded only when the Analytics page shows its charts. The KPI
tiles render without waiting for it.

We will turn animation off for every chart when `prefers-reduced-motion: reduce` is set. The chart wrapper
(`features/analytics/Chart.tsx`) sets `animation: false` in that case and exposes `data-animation="on|off"`
on the chart container, so a test can check it.

## Software of unknown provenance (SOUP) facts
- **Name and version:** `echarts` 6.1.0, pinned exactly. Its runtime dependencies `zrender` and `tslib`
  arrive with it and are fixed in `frontend/package-lock.json`.
- **Licence:** Apache-2.0 (`npm view echarts license`).
- **Released:** 2026-05-19.
- **Bundle impact (vite build of this change):** the ECharts chunk (`Charts-*.js`) is 559 kB, 189 kB gzip.
  It loads only on the Analytics page. The main chunk is 749 kB, 227 kB gzip, and the page code adds a few
  kB to it. A size before this change was not measured separately.
- **Audit:** `npm audit --omit=dev` on the lock file, run on 2026-11-03, reports no known vulnerabilities
  in the production dependencies (151 packages).
- **Anomalies:** none recorded at this change.

## Alternatives considered
- **Recharts:** React components, easy to read, but it draws each chart as SVG with its own animation props
  and has no single switch for animation across charts. The WIP limit mark and the funnel need custom
  shapes, so we would write more code than with ECharts.
- **Chart.js:** a small canvas library with a plugin system. The WIP limit marks and the funnel need
  plugins or custom controllers, and animation is set per chart, so the reduced-motion rule would be
  repeated in every chart.
- **Hand-written SVG:** no dependency and no SOUP entry. Each chart type (line, bar, pie, funnel, limit
  marks, tooltips, legend) would be our own code to write, test and keep accessible. More code than a
  reviewed library for a page that must stay simple (KISS).
- **Full `echarts` import:** the same library with every chart type. It is larger, and the bare entry
  point is what the tree-shaking rule forbids.

## Consequences
- **Easier:** one library draws every chart type the page and TT-010 need. One animation switch covers all
  charts. The page code stays small because the chart wrapper hides the library's options.
- **Harder:** the library is a SOUP item. Each version bump needs a new SOUP check, a new pin, and an
  update of this ADR or a new ADR. The chart chunk is about 189 kB gzip on first visit to the page.
- **Safety, security and privacy:** the chart library gets only numbers and labels computed by the
  server. It handles no personal health data. Its licence and audit result are recorded above.
- **Data integrity:** charts draw the values the API returns and compute no KPI (REQ-TT-009-18).
- **Verification:** `tests/test_echarts_soup.py` guards the pin, the release age and the import list.
  The Playwright test for reduced motion checks `data-animation="off"` on every chart (`e2e/tests/analytics.spec.ts`).
- **TT-010:** reuses this wrapper (`features/analytics/Chart.tsx`) and the `echarts.ts` import list. A new
  chart type needs a new `use(...)` line there, and nothing else in the app imports ECharts. TT-010's timeline uses the ECharts custom series (`CustomChart`), registered in the same file.
