---
title: "Scope: TT-073 Roadmap timeline: reach any date, past or future, and fix the graph view for good"
summary: "Change type: bug fix, released as fix: (patch) per the maintainer's standing rule. Ticket: TT-073, after TT-028 (canvas too large) and TT-037 (stretch narrow windows). Status: G1 approved by the maintainer on 2026-11-13 (D1, D2."
type: "spec"
status: "done"
tags: ["spec", "tt-073"]
aliases: ["TT-073"]
related: []
updated: 2026-11-13
---

# Scope: TT-073 Roadmap timeline: reach any date, past or future, and fix the graph view for good

_Change type: bug fix, released as `fix:` (patch) per the maintainer's standing rule. Ticket: TT-073, after
TT-028 (canvas too large) and TT-037 (stretch narrow windows). Status: G1 approved by the maintainer on
2026-11-13 (D1, D2 as proposed in the task), G2+G3 approved on 2026-11-13 (D3-D6), relayed by the main
session; see log.md._

## Problem report
- **Observed:** "In the Roadmap graph, when the tasks are really old, I cannot scroll up to them, and same for
  the future." "Up" is the time axis (sideways, towards the past): the rows scroll vertically without trouble.
- **Expected:** every task with a due date can be reached on the timeline, however old or far ahead, at every
  zoom, by wheel, trackpad, scrollbar, drag or touch, with the rail and the bars aligned; no blank, clipped or
  blurry canvas.
- **How to reproduce:** a project with seven tasks, today 2026-11-13: done 5 years ago, 400 days ago, one from
  120 days ago to 20 days ahead, one this week, one 3 years ahead, one with only a due date 900 days ahead, one
  unscheduled. Open the roadmap at each zoom with the 6- and 24-month windows (temporary spec, 8 runs).
  Every run: the API and the page hold 3 of the 6 dated bars (the old two and the one 3 years ahead are
  missing), the leftmost date the scroller reaches is 1 Oct 2026, and the bar from 120 days ago is cut at
  1 Oct.

## Root cause
1. **The server cuts the range (the reported bug).** `window_for` (`backend/app/services/roadmap.py:46-50`)
   fixes the window at the first day of last month, 1 to 24 months long (`months`, default 6; the page's
   Window select offers 3, 6, 12, 24). `build_roadmap` drops every bar that does not overlap it
   (`roadmap.py:197-198`). The timeline is exactly that window (`layoutFor`, `frontend/src/features/roadmap/model.ts:84-90`),
   so the scroll range ends at its edges in both directions and at every zoom: an older or later task is not
   hidden off screen, it is not in the response at all.
2. **One canvas for the whole window (why simply widening the window is not enough).** The timeline is one
   ECharts canvas as wide as the window and as tall as all rows (`Timeline.tsx:382`). Chromium draws nothing on
   a canvas over 2^28 px or about 65,000 px wide (measured here: 73,000 × 100 blank, 29,240 × 11,200 blank;
   iOS Safari's area limit is far lower). `pixelRatioFor` (`model.ts:93`, TT-028) only falls back to ratio 1,
   which blurs the chart and still fails once the canvas at ratio 1 is too large: today at Days over 24 months
   with 328 or more rows; with a window covering the tasks' full range, at Days for any range over about
   4.5 years, with a single row.

So the fix needs both approved decisions: D2 (the server sends every dated task and a window covering them)
and D1 (a canvas the size of the visible box, so the range can be any length).

## Goal
Every dated task is reachable on the timeline at every zoom, and the timeline is drawn sharp at any range and
any number of rows.

## Decisions
| # | Question | Decision | Status |
|---|---|---|---|
| D1 | One big canvas or only the visible window? | Only the visible window: one canvas the size of the visible box, `position: sticky` inside the full-size timeline, so native scrolling (wheel, trackpad, scrollbar, keyboard, touch) and the rail and header alignment stay as they are; each scroll redraws the visible days and rows. No canvas-size limit, always the screen's pixel ratio. | approved at G1 |
| D2 | Range | The tasks' range plus one zoom unit each side, always including today. The server's window is the data's range (bars, milestones, today); the browser adds the zoom unit, since only it knows the zoom. At Days the margin is 7 days (G2+G3), so no margin is shorter than a week. | approved at G1, margin at G2+G3 |
| D3 | The Window select and `months` | Removed (page, URL, REST, MCP): the window is the data's range, so a length means nothing. An old link with `months=` opens normally. | approved at G2+G3 |
| D4 | Absurd dates (a year typed as 2999) | The scale shrinks only when the timeline would be wider than 8,000,000 px (browsers cannot lay out much wider elements: Firefox stops near 17.9 million px), so even then every date stays reachable. | approved at G2+G3 |
| D5 | Controls from the task's expected outcome | A Today button above the timeline; a click or focus on a rail row scrolls its bar into view (a click still opens the task); dragging the empty timeline with the mouse pans it. | approved at G2+G3 |
| D6 | New data moves the range | When the range or scale changes with the same zoom (new or moved task, resize), the date at the left edge stays put; a zoom change or opening the page goes to today, as now. | approved at G2+G3 |

## Added after the G4 review (2026-11-13)
Plan dates between 1900 and 2199 (tasks and milestones, REST and MCP); `get_roadmap` refuses `months`; one
redraw per frame, hover and press decided from the live scroll position, the hover box kept across redraws;
a drag that survives a scroll; touch never drags a bar; the leftmost period's label sticks; the empty note
beside the phone rail; TEST-TT-037-02 made explicit again; `visibleItems` reads only the view's rows.

## In scope
`services/roadmap.py` (window and bars), the REST route and MCP `get_roadmap` (no `months`);
`features/roadmap/model.ts` (margin, cap, visible window, reveal), `chartOption.ts` (draw only the visible
window), `Timeline.tsx` (sticky canvas, scroll, labels, Today, reveal, pan, keep place), `RoadmapPage.tsx`,
`useRoadmap.ts`, `lib/types.ts`; the `lowRes` option of `features/analytics/Chart.tsx` (no longer used);
backend, model and browser tests; CLAUDE.md, README, docs/mcp-tools.md.

## Out of scope
Virtualising the rail's rows (DOM rows are cheap; only the canvas had a size limit); scrolling beyond the
range; a zoom that follows the wheel or a pinch; keeping the place across a zoom change; a minimap or
overview strip; changing how a bar's start is chosen (start date, else creation date); a year typed with two
digits being drawn as 1926 (`Date.UTC` reads years 0-99 as 1900-1999): after the G4 review such a date is
refused at the source (REQ-TT-073-13, dates between 1900 and 2199), so it cannot be stored any more; the analytics
charts.

## Affected software items
| Item | Safety class | How it is affected |
|---|---|---|
| Backend API (`services/roadmap.py`, `api/roadmap.py`, `mcp_server.py`) | A | Window is the data's range, every dated task is a bar, no `months`. |
| Frontend (`features/roadmap/*`, `features/analytics/Chart.tsx`) | A | Visible-window canvas, margin, cap, controls; Window select removed. |

## Regulatory impact screen
| Question | Answer | Notes |
|---|---|---|
| Can this change affect patient safety or a clinical output? (ISO 14971) | no | Not a medical device. |
| Does it change how personal or health data is collected, stored, shared or deleted? (GDPR) | no | The same tasks, to the same project admins. |
| Does it touch authentication, authorization, secrets, network exposure or logging? (ISO 27001) | no | The roadmap stays project-admin only (`milestones.project_for_admin`). |
| Does it create, change or delete a GxP record or its audit trail? (ALCOA+) | no | Dragging a bar still saves through `update_task`, recorded as before. |
| Does it add or update third-party software (SOUP)? (IEC 62304) | no | ECharts is used as before. |
| Does it change user-facing behavior, labeling or instructions for use? | yes | The whole range is shown; Window select gone; Today button; README and CLAUDE.md updated. |

## Safety impact
None (class A).
