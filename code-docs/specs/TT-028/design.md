---
title: "Design: TT-028"
summary: "model.ts gains pixelRatioFor(width, height, dpr): the screen's ratio, unless width × dpr passes 32,767 or width × height × dpr² passes 2²⁸, then 1. Timeline passes it to Chart (which today takes lowRes, meaning ratio 1; it."
type: "spec"
status: "done"
tags: ["spec", "tt-028"]
aliases: ["TT-028"]
related: []
updated: 2026-11-03
---

# Design: TT-028

## Approach
`Zoom` gains `"day"`. `PX_PER_DAY.day = 40`; `ZOOMS` gets `{ value: "day", label: "Days" }` first, so the
buttons read Days, Weeks, Months, Quarters. `ticksFor("day")` returns a labelled tick for every day
(`Mo 2`, or `1 Nov` on the 1st), major on Mondays and the 1st. Everything else (bars, milestones, today,
drag) already goes through `layoutFor` / `xOf` / `dayAt`, so it follows the scale.

`model.ts` gains `pixelRatioFor(width, height, dpr)`: the screen's ratio, unless `width × dpr` passes
32,767 or `width × height × dpr²` passes 2²⁸, then 1. `Timeline` passes it to `Chart` (which today takes
`lowRes`, meaning ratio 1; it becomes the existing `lowRes` flag computed from this function together with
the existing > 150 rows rule).

## Decisions
| Decision | Rationale | Rejected alternatives (one line each) | ADR |
|---|---|---|---|
| 40 px per day | Room for a 4-character label; a 24-month window stays under 32,767 px. | 48 px: 24 months is 35,088 px, over the limit at any density. | |
| Fall back to ratio 1 by size | Generic; also protects Weeks with many rows. | Cap the window at Days: hides part of the plan. | |

## Software items and interfaces
| Item | Change | Interface / contract | Requirements |
|---|---|---|---|
| `lib/types.ts` | `Zoom` adds `"day"` | | REQ-TT-028-01 |
| `features/roadmap/useRoadmap.ts` | `ZOOMS` entry | URL `zoom=day` | REQ-TT-028-01 |
| `features/roadmap/model.ts` | `PX_PER_DAY.day`, `ticksFor("day")`, `pixelRatioFor` | | REQ-TT-028-01, 02, 03 |
| `features/roadmap/Timeline.tsx` | `lowRes` from `pixelRatioFor` | | REQ-TT-028-03 |

## SOUP changes
N/A.
