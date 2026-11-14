---
title: "Design: TT-066"
summary: "Status: G3 approved by the main session on the maintainer's behalf (delegation, 2026-11-07). No ADR: frontend layout only, no new item, interface or package."
type: "spec"
status: "done"
tags: ["spec", "tt-066"]
aliases: ["TT-066"]
related: []
updated: 2026-11-07
---

# Design: TT-066

_Status: G3 approved by the main session on the maintainer's behalf (delegation, 2026-11-07). No ADR: frontend
layout only, no new item, interface or package._

## Visual direction
The app's own tokens only (`theme.css`: `bg`, `surface`, `surface-2`, `ink`, `ink-soft`, `line`, `accent`,
`prio-*`, `claude`; `font-display` for headings and figures). One element carries weight: My tasks is the
only bordered surface on the page; the strip is a row of light tiles; the side column has no boxes, only
small headings and rules. Colour marks state (overdue, blocked, this week's bar, changes pill), never
decoration, and text is always `ink` or `ink-soft` so all 8 themes keep their contrast.

```
Good evening, ana · Saturday 7 November                [+ New personal task] [New idea]
[! 2 Overdue] [1 Due today] [3 Due this week] [4 In progress] [0 Blocked]
+-------------------------------------------+   My projects
| My tasks 9   [By project|By due] [Open v] |   • Alpha  admin        3 changes
|            [Filters · 1]                  |     12 open · 4 mine · 7 done in 30 days...
| ● Alpha › Board                           |   ───────────
| • TT-012 Ship the importer   Nov 5 AG [Todo v]  My numbers  ▁ ▁ ▃ ▁ █
| • TT-019 ...                              |   [lead time] [ideas → tasks]
| ● Personal › Board                        |   ───────────
| ...                                       |   Ideas and Claude / Recent activity
+-------------------------------------------+
```

## Components (`features/home/`)
- `Home.tsx`: header (greeting by the browser's hour, `toLocaleDateString` weekday/day/month; `NewPersonalTask`
  dialog using My work's personal project id; `NewIdeaDialog` then `/ideas?idea=<id>`), `Attention`, and a grid
  `min-[1100px]:grid-cols-[minmax(0,1fr)_minmax(0,22.5rem)]` with `MyTasks` and an `aside "At a glance"`.
- `Attention.tsx`: `ATTENTION` (kind, label, icon, warns) and `attentionOf(params)`; tiles in a
  `flex overflow-x-auto` list (each `min-w-[8.5rem] flex-1`), `useSetSearchParam("attention")`.
- `MyTasks.tsx` (replaces `ToDo.tsx`): My work's logic unchanged (status, grouping, filters in the URL, `?task=`,
  refusals), plus the `attention` narrowing (ids from `HomeData.highlights[kind]`); `Row`, `Group` (`role=group`,
  sticky `h3`); `PAGE_PARAMS` keeps `attention` and `numbers` when filters change.
- `FilterBar` gains `compact`: desktop `FilterPopover` (a `relative` wrapper, `role=dialog "Filters"` panel,
  document `pointerdown`/`keydown` listeners while open); the phone keeps its sheet.
- `Block.tsx`: unboxed section with a small heading; `blockAction` for links beside it.
- `ProjectCards.tsx`: rows; `RecentActivity.tsx`: one sorted timeline of changes and mentions, `SHOWN = 5`.

## Rejected alternatives
- A Radix popover package: new SOUP for one panel; a small component does it.
- Reusing `dropdown-menu.tsx` for the filters: a menu moves focus between items and closes on typing, which
  breaks the search field.
- Keeping board cards in a grid: the maintainer's main complaint; rows scan better and keep the picker.
- Storing the tile, grouping or "Show more" per person: the URL already keeps what the person is looking at.
