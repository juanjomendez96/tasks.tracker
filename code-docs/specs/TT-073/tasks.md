---
title: "Tasks: TT-073"
summary: "The ordered build tasks of TT-073, each with its requirements and tests."
type: "spec"
status: "done"
tags: ["spec", "tt-073"]
aliases: ["TT-073"]
related: []
updated: 2026-11-13
---

# Tasks: TT-073

_Ordered. Each task is one red-green-refactor cycle and one commit. Only what is listed here gets built._

| # | Task | Requirements | Tests | Status |
|---|---|---|---|---|
| 1 | Server: every dated task is a bar, window = data range, no `months` (REST, MCP, docs/mcp-tools.md); old window tests rewritten | REQ-TT-073-01, REQ-TT-073-02 | TEST-TT-073-01, TEST-TT-073-02 | done |
| 2 | Model: margin by zoom unit, width ceiling, `viewFor`, `visibleItems`, `revealLeft`; checks in `e2e/tests/roadmap-model.spec.ts` | REQ-TT-073-03, 04, 05, 06, 09 | TEST-TT-073-03, TEST-TT-073-04, TEST-TT-073-05 | done |
| 3 | Timeline: sticky view-sized canvas redrawn on scroll, label chunks, pointer against the view, hover card at the view's edge; `pixelRatioFor` and `lowRes` removed; Window select and `months` removed from the page; existing roadmap specs updated (TT-028-01/03, TT-037, URL) | REQ-TT-073-02, 05, 06, 12 | TEST-TT-073-06, TEST-TT-073-07, TEST-TT-073-08, TEST-TT-073-12 | done |
| 4 | Controls: opens at today, Today button, rail row reveals its bar, mouse pan, keep the left-edge date | REQ-TT-073-07 to 11 | TEST-TT-073-09, TEST-TT-073-10, TEST-TT-073-11 | done |
| 5 | Docs (CLAUDE.md, README), verification, matrix | all | - | done |
| 6 | Plan dates between 1900 and 2199 (`services/dates.py`, tasks and milestones); `get_roadmap` refuses `months`; REST and MCP docs; URL-filter spec without `months` | REQ-TT-073-13, REQ-TT-073-14 | TEST-TT-073-13, TEST-TT-073-14 | done |
| 7 | Pointer: `barAt` hit test on the live view, one redraw per frame, hover box kept across redraws, touch never drags (a tap opens), drag includes the scroll and ends on a layout change | REQ-TT-073-05, REQ-TT-073-15, REQ-TT-073-16 | TEST-TT-073-08, TEST-TT-073-15, TEST-TT-073-16 | done |
| 8 | Sticky leftmost period label; empty note beside the phone rail; `visibleItems` by row range | REQ-TT-073-05, REQ-TT-073-17 | TEST-TT-073-05, TEST-TT-073-08, TEST-TT-073-17 | done |
| 9 | TEST-TT-037-02 explicit again (Months and Quarters stretch a seeded short range in a 1920 px window); long ranges keep each zoom's scale | REQ-TT-037-02 | TEST-TT-037-02, TEST-TT-073-06 | done |
| 10 | Docs, verification, matrix again | all | - | done |

## Tests
| Test | Checks |
|---|---|
| TEST-TT-073-01 | pytest: old, straddling and far bars are all returned, unclipped |
| TEST-TT-073-02 | pytest: window from data, today and milestones; MCP has no `months` |
| TEST-TT-073-03 | model: margin and snapping per zoom |
| TEST-TT-073-04 | model: scale ceiling |
| TEST-TT-073-05 | model: `viewFor` at both ends, `visibleItems` bounded by the view, `revealLeft` |
| TEST-TT-073-06 | e2e per zoom: oldest and newest bars drawn at their rail rows after scrolling to each end |
| TEST-TT-073-07 | e2e: Days over the long range at scale factor 2, canvas no wider than the box, ratio 2; labels bounded |
| TEST-TT-073-08 | e2e phone: a swipe over the timeline scrolls it |
| TEST-TT-073-09 | e2e: opens at today per zoom; Today button |
| TEST-TT-073-10 | e2e: focusing the oldest row brings its bar into view; a click still opens the task |
| TEST-TT-073-11 | e2e: mouse pan; a new older task keeps the left-edge date |
| TEST-TT-073-12 | e2e: at the oldest end, hover shows the card and a drag saves dates one week later |
| TEST-TT-073-13 | pytest: dates outside 1900-2199 refused (tasks, milestones, REST, MCP); old data still editable |
| TEST-TT-073-14 | pytest: `get_roadmap` with `months` raises the ToolError; e2e: `months=` in a page URL is ignored |
| TEST-TT-073-15 | e2e: drag one day, scroll five days, drop: saved six days later |
| TEST-TT-073-16 | model: `barAt`; e2e: the hover box stays while the bar stays under the pointer |
| TEST-TT-073-17 | e2e: the leftmost month's label is whole at the rail's edge, desktop and phone |
