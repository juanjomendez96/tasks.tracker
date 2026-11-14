---
title: "Design: TT-015"
summary: "Design of TT-015."
type: "spec"
status: "done"
tags: ["spec", "tt-015"]
aliases: ["TT-015"]
related: []
updated: 2026-11-03
---

# Design: TT-015

## Approach
`lib/searchParams.ts` exports `useSetSearchParam()`. It returns `set(name, value)`, which builds the next
params from `window.location.search` (the URL as it is now, updated synchronously by the router after each
change), sets or deletes the one key, and calls `setSearchParams(next, { replace: true })`. The three pages
replace their local `set` / `setParam` with it; Analytics keeps its extra `setPick(null)` after the call.

## Decisions
| Decision | Rationale | Rejected alternatives (one line each) | ADR |
|---|---|---|---|
| Read `window.location.search` at call time | Always the latest URL, whatever has rendered. | `setParams(prev => …)`: React Router's updater is built from the same render's params, so it is stale too. | |
| One shared helper | Three copies of the same bug; one fix and one place to test. | Patch each page: the pattern would come back. | |

## Software items and interfaces
| Item | Change | Interface / contract | Requirements |
|---|---|---|---|
| `lib/searchParams.ts` | new | `useSetSearchParam() → (name, value) => void` | REQ-TT-015-01, 02 |
| `features/roadmap/RoadmapPage.tsx`, `features/analytics/AnalyticsPage.tsx`, `features/ideas/Ideas.tsx` | use the helper | | REQ-TT-015-01, 02 |

## SOUP changes
N/A.
