---
title: "Design: TT-029"
summary: "Design of TT-029."
type: "spec"
status: "done"
tags: ["spec", "tt-029"]
aliases: ["TT-029"]
related: []
updated: 2026-11-04
---

# Design: TT-029

## Approach
- **API:** `RoadmapBar` gains `status_color: str | None` (the column's colour) and `status_rank: int`
  (index of the column among its board's columns, by position). The status name is already
  `task.column_name`; `done` already says whether the column is a done column.
- **Colour:** `statusColor(bar, palette)` in `features/roadmap/model.ts`: `status_color` if set; else
  `done` → `palette.ok`; rank 0 → grey (`palette.soft`); else `RAMP[(rank - 1) % RAMP.length]`
  (blue, amber, purple, teal, pink). Bars (`chartOption.ts`) and the legend both call it, so they cannot
  disagree. Done bars keep their lighter opacity.
- **Hover box:** `Timeline` keeps the task under the pointer in the existing `focus` state; the chart's
  `mouseover`/`mouseout` on a bar now set it too (the rail already does). A DOM box (`role="tooltip"`,
  `BarCard` in `Timeline.tsx`) is placed beside the bar inside the timeline, using `xOf` and the row, and
  flips left near the right edge. No chart tooltip.
- **Legend:** `role="list" aria-label="Statuses"` above the timeline, unique (name, colour) pairs from the
  drawn bars, ordered by rank.

- **Sidebar peek:** `Sidebar` gains a `peek` state. On a hover-capable pointer (`(hover: hover)` media
  query) and while collapsed, `mouseenter` on the aside starts a 150 ms timer that sets `peek`;
  `mouseleave` clears both. The outer wrapper keeps `w-14`, so the page does not move; while peeking
  the aside is `absolute` `w-60` with a shadow over the page and renders the open layout. Nothing is
  stored. The expand button sets `collapsed=false` and clears `peek`.

## Decisions
| Decision | Rationale | Rejected alternatives (one line each) | ADR |
|---|---|---|---|
| Default colour by column position | Works with no setup on every board. | Hash of the name: unrelated colours for related stages. | |
| Peek over the page, after 150 ms | The page does not jump under the pointer; a pointer passing across does not open it. | Push the page aside: content jumps on every pass. |
| DOM box, not ECharts tooltip | Same box for the rail's keyboard focus; styled with the app's tokens; testable by role. | ECharts tooltip: canvas-only trigger, no keyboard. | |

## Software items and interfaces
| Item | Change | Interface / contract | Requirements |
|---|---|---|---|
| `schemas.RoadmapBar`, `services/roadmap.py` | 2 fields | `status_color`, `status_rank` | REQ-TT-029-01 |
| `features/roadmap/model.ts` | `statusColor`, `RAMP` | | REQ-TT-029-02, 04 |
| `features/roadmap/chartOption.ts` | bar fill | | REQ-TT-029-02 |
| `features/roadmap/Timeline.tsx` | hover box, chart hover, legend | | REQ-TT-029-03, 04 |

| `features/projects/Sidebar.tsx` | peek on hover | | REQ-TT-029-05 |

## SOUP changes
N/A.
