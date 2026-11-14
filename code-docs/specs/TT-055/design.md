---
title: "Design: TT-055"
summary: "Status: G3 approved by the main session on the maintainer's behalf (delegation, 2026-11-07). No ADR: one optional query argument and one client filter; nothing stored, easy to reverse."
type: "spec"
status: "done"
tags: ["spec", "tt-055"]
aliases: ["TT-055"]
related: []
updated: 2026-11-07
---

# Design: TT-055

_Status: G3 approved by the main session on the maintainer's behalf (delegation, 2026-11-07). No ADR: one
optional query argument and one client filter; nothing stored, easy to reverse._

## Board (`lib/filters.ts`, `FilterBar.tsx`, `Board.tsx`)
- `Filters.milestone?: string`: a milestone id or `"none"`. `paramsToFilters`/`filtersToParams` read and
  write `milestone`; `isEmpty` and `countActive` count it; `matches` compares `task.milestone_id`.
- `FilterBar` takes an optional `milestones: MilestoneRef[]`; when given (the board, not My work) it shows
  a `Milestone` select: "Any milestone", "No milestone", then each milestone by target date. A selected id
  that is not in the list still shows as "Milestone <id>", like the assignee select.
- `Board` builds the list from the milestones the board's tasks carry, plus the project's milestones for
  project admins (`useMilestones(project, isAdmin)`, already used by the task dialog). Non-admins cannot
  list milestones (TT-010), and a milestone with no task on the board shows nothing anyway.
- The phone sheet renders the same `FilterControls`, so it gets the select for free.

## Roadmap
- Server side, not client side: bars get their `row` from the server's lane layout (subtasks under their
  parent), and unscheduled tasks carry no milestone, so filtering on the client would leave gaps and could
  not filter the panel. `build_roadmap(..., milestone: str | None)`: `"none"` keeps tasks without one, a
  number keeps that milestone's, anything else raises `Invalid`. Same argument on the router and on MCP
  `get_roadmap`.
- `readParams` reads `milestone` into `RoadmapFilters`; `api.roadmap` passes it; the page adds the select
  (options from `roadmap.milestones`), written with `useSetSearchParam`.

## Tests
- `backend/tests/test_roadmap.py`: the filter for an id, `none`, a bad value; the MCP parity test gets a
  milestone case.
- `e2e/tests/milestone-filter.spec.ts`: board filter, reload, saved view, roadmap select; the phone sheet in
  `tests/phone/board.spec.ts`.

## Rejected alternatives
- Client-side roadmap filtering: gaps in the lanes and no filter for the unscheduled panel.
- A milestones endpoint for every member: a new permission for a list the board's tasks already give.
- Several milestones at once (a menu of checkboxes): not asked.
