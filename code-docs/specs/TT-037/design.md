---
title: "Design: TT-037"
summary: "Status: draft for gate G3 (Class A: one approval with G2). Assumes D1 (a), the scale stretches. No ADR, no SOUP."
type: "spec"
status: "done"
tags: ["spec", "tt-037"]
aliases: ["TT-037"]
related: []
updated: 2026-11-06
---

# Design: TT-037

_Status: draft for gate G3 (Class A: one approval with G2). Assumes D1 (a), the scale stretches. No ADR, no SOUP._

## Approach
- **`model.ts`:**
  ```ts
  export function layoutFor(roadmap: Roadmap, zoom: Zoom, available = 0): Layout {
    const startDay = dayOf(roadmap.window.start);
    const endDay = dayOf(roadmap.window.end) + 1;
    const days = endDay - startDay;
    // A short window is drawn wider so it fills the box (TT-037); a long one keeps its zoom and scrolls.
    const pxPerDay = Math.max(PX_PER_DAY[zoom], available / days);
    return { startDay, endDay, pxPerDay, width: Math.round(days * pxPerDay) };
  }
  ```
  Everything else (`xOf`, `dayAt`, ticks, chips, `BarCard`, drag in `Timeline.tsx`) already reads
  `layout.pxPerDay`, so it follows.
- **`chartOption.ts`:** `planFor(roadmap, zoom, available)` passes it on.
- **`Timeline.tsx`:** a `ResizeObserver` on the scrolling box (`scroller`) sets
  `available = scroller.clientWidth - RAIL` in state (rounded down to whole pixels, set only when it
  changes); `planFor(roadmap, zoom, available)` is memoised on it. `clientWidth` excludes the vertical
  scrollbar and does not change when the content fits, so there is no feedback loop. Before the first
  measurement `available` is 0: the base scale, as today, for one frame.
- **`data-px-per-day`** keeps reporting `layout.pxPerDay` (now possibly stretched; the existing tests'
  exact values hold because their windows are wide at 1440 px).
- **Tests:** `e2e/tests/roadmap-fill.spec.ts` (seeded project, dated tasks and milestones):
  - for each zoom × window (3, 6, 12, 24 months) at 1440 × 900: no blank band
    (`timeline.width ≥ box.clientWidth − 232 − 1`), the chart canvas as wide as the timeline; the scale
    is the base value when the base width already fills, larger otherwise (REQ-TT-037-01, 02);
  - Quarters, 6 months: viewport 1920 then back to 1440 (REQ-TT-037-03);
  - Quarters, 6 months: Today pill and a milestone chip at their dates; drag a bar's end by 10 days'
    width and the due date moves 10 days (REQ-TT-037-04);
  - `evidence(page, "roadmap-quarter-filled")`.
  Seen failing before the change (Quarters 3 and 6 months, Months 3 months).

## Decisions
| Decision | Rationale | Rejected alternatives (one line each) | ADR |
|---|---|---|---|
| Stretch the scale, not the window (D1) | Never draws days the server did not answer for; dates stay where the labels say. | Stretch the window: empty months that may in fact hold tasks outside the fetched window. A longer default window per zoom: fills one screen width only. | |
| Measure the box with `ResizeObserver` | Follows window resizes and the sidebar; no polling. | `window.innerWidth` arithmetic: wrong with the side panels and the sidebar. CSS `width: 100%` on the chart: the scale and the header labels would no longer match the canvas. | |
| Stretch only, never shrink | Wide windows keep scrolling as today (TT-028 unchanged). | Fit everything to the box: Days over 24 months would be unreadable. | |

## Software items and interfaces
| Item | Change | Interface / contract | Requirements |
|---|---|---|---|
| `frontend/src/features/roadmap/model.ts` | `layoutFor(roadmap, zoom, available)` | | REQ-TT-037-01, 02 |
| `frontend/src/features/roadmap/chartOption.ts` | `planFor(…, available)` | | REQ-TT-037-01, 04 |
| `frontend/src/features/roadmap/Timeline.tsx` | box measurement | | REQ-TT-037-03, 04 |
| `e2e/tests/roadmap-fill.spec.ts` | new | | REQ-TT-037-01 to 04 |

## SOUP changes
None.
