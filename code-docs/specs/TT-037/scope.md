---
title: "Scope: TT-037 The roadmap fills its width at every zoom"
summary: "Change type: bug fix (released as fix:, patch). Ticket: TT-037. Status: draft for gate G1. Joins the branch fix/tt-033-036-copy-ports-ci-analytics and PR #34 (TT-033 to TT-036) at the maintainer's request."
type: "spec"
status: "done"
tags: ["spec", "tt-037"]
aliases: ["TT-037"]
related: []
updated: 2026-11-06
---

# Scope: TT-037 The roadmap fills its width at every zoom

_Change type: bug fix (released as `fix:`, patch). Ticket: TT-037. Status: draft for gate G1._
_Joins the branch `fix/tt-033-036-copy-ports-ci-analytics` and PR #34 (TT-033 to TT-036) at the
maintainer's request._

## Goal
At every zoom the roadmap's plot reaches the right edge of its box: no blank band. When the window is
wider than the box at the zoom's scale, it scrolls as today.

## Problem report
- **Observed (maintainer, 2026-11-06):** at the Quarters zoom a large blank band appears to the right of
  the plot. Reproduced on stack `tt-033-035` (viewport 1440 × 900, side panels shown, so the scrolling box
  is 830 px wide and the timeline area beside the 232 px rail is 598 px):

  | Zoom | 3 months | 6 months (default) | 12 months | 24 months |
  |---|---|---|---|---|
  | Days (40 px/day) | fills | fills | fills | fills |
  | Weeks (16) | fills | fills | fills | fills |
  | Months (6) | **46 px blank** | fills | fills | fills |
  | Quarters (2.4) | **377 px blank** | **161 px blank** | fills | fills |

  On a wider screen (or with the sidebar collapsed) the blank band grows and also hits Months at 6 months
  and Quarters at 12 months. Screenshot: `e2e/evidence/roadmap-quarter-before.png` (Quarters, 6 months).
- **Cause:** the timeline's width is the window's days times a fixed scale, with nothing tied to the box:
  `layoutFor` in `frontend/src/features/roadmap/model.ts:78-83` returns
  `width: Math.round((endDay - startDay) * PX_PER_DAY[zoom])` (`PX_PER_DAY` at `model.ts:9`,
  `quarter: 2.4`), and `Timeline.tsx` sizes the content (`:237`), the header (`:245`), the plot (`:338`) and the chart
  (`Chart … width={layout.width}`, `:368`) with it. The server's window is months long
  (`services/roadmap.py:46-50`, from the first day of last month), so 6 months at 2.4 px/day is 437 px.
  The scrolling box is wider, and the part to the right of the plot is empty (the header's background
  runs on, the grid stops). `pixelRatioFor` (TT-028) and the x-axis bounds are not involved: they only
  matter for canvases that are too large.
- **Expected:** the plot fills the box at every zoom; lanes, milestones, today line, bars and dragging
  keep working; the 500-task view (TT-028) is unchanged.
- **How to reproduce:** a project with a few dated tasks and milestones; Roadmap → Quarters, window
  6 months, at 1440 px wide.

## Decision (proposal, to confirm at G1)
| # | Question | Options | Proposal |
|---|---|---|---|
| D1 | What stretches when the window is narrower than the box | (a) the **scale**: px per day becomes `max(PX_PER_DAY[zoom], available / days)`, the same window (same dates, same tasks) drawn wider; (b) the **time window**: draw more days than the server's window so the base scale fills the box (the extra months would show no tasks, because the server only returns tasks in its window, and look empty although they may not be); (c) a longer default window per zoom (fills at one screen width only) | **(a) the scale.** It never shows days the server did not answer for, and the quarter, month and week labels stay where they are (they are dates, not pixels). |

## In scope
- `model.ts`: `layoutFor(roadmap, zoom, available)` stretches the scale when `days × PX_PER_DAY[zoom]`
  is less than `available`; otherwise as today.
- `Timeline.tsx`: measures the scrolling box's inner width (minus the rail) with a `ResizeObserver` and
  passes it through `planFor`; everything already reads `layout`, so the header, the plot, drag and drop
  follow.
- A Playwright regression test over the four zooms and windows, and `evidence(page, "roadmap-quarter-filled")`.

## Out of scope
- Changing `PX_PER_DAY` or the server's window rules.
- Shrinking a wide timeline to fit (it keeps scrolling).
- Any other roadmap behaviour (labels per zoom, milestone chips, colours).

## Affected software items
| Item | Safety class | How it is affected |
|---|---|---|
| Frontend (`features/roadmap/model.ts`, `chartOption.ts`, `Timeline.tsx`) | A | Scale computed from the box width. |
| Backend, database | A | None. |

## Regulatory impact screen
| Question | Answer | Notes |
|---|---|---|
| Can this change affect patient safety or a clinical output? (ISO 14971) | no | Not a medical device. |
| Does it change how personal or health data is collected, stored, shared or deleted? (GDPR) | no | |
| Does it touch authentication, authorization, secrets, network exposure or logging? (ISO 27001) | no | |
| Does it create, change or delete a GxP record or its audit trail? (ALCOA+) | no | |
| Does it add or update third-party software (SOUP)? (IEC 62304) | no | |
| Does it change user-facing behavior, labeling or instructions for use? | yes | The plot fills the box; no docs change expected beyond a CLAUDE.md line on the scale. |

## Safety impact
None.
