---
title: "Design: TT-068"
summary: "Status: G3 approved by the main session on the maintainer's behalf (delegation, 2026-11-07). No ADR: frontend layout only, no new item, interface or package."
type: "spec"
status: "done"
tags: ["spec", "tt-068"]
aliases: ["TT-068"]
related: []
updated: 2026-11-07
---

# Design: TT-068

_Status: G3 approved by the main session on the maintainer's behalf (delegation, 2026-11-07). No ADR:
frontend layout only, no new item, interface or package._

```
Good evening, ana · Saturday 7 November                [+ New personal task] [New idea]
[! 2 Overdue] [1 Due today] [3 Due this week] [4 In progress] [0 Blocked]
+-------------------------------------------+  +----------------+
| My tasks 9   [By project|By due] ...      |  | My projects    |
| rows ...                                  |  | rows ...       |
+-------------------------------------------+  +----------------+
+--------------------+ +--------------------+
| My numbers         | | Ideas and Claude   |
+--------------------+ +--------------------+
+-------------------------------------------+
| Recent activity                Show 3 more |
+-------------------------------------------+
```

## Components (`features/home/`)
- `Block.tsx`: the card (D1): `section` with `rounded-card border border-line bg-surface`, header with
  `border-b` and the `text-lg` heading, body `p-4` (`p-3` on phones). An optional `className` lets Home
  span Recent activity across the grid.
- `Home.tsx`: the outer grid stays (`min-[1100px]:grid-cols-[minmax(0,1fr)_minmax(0,22.5rem)]`); the main
  column is a flex column with `MyTasks` and a `@container` holding the cards' grid
  (`grid-cols-1 min-[1100px]:@[40rem]:grid-cols-2`, Recent activity `col-span-full`); the
  `aside "At a glance"` holds only `ProjectCards`. DOM order is the reading order, so one column needs no
  reordering.
- `MyNumbers.tsx`: when every week has 0 tasks, one `p` "Nothing finished in the last N weeks" replaces the
  chart and its axis labels (D5).

- `groups.ts`: `useFoldedGroups(username)`, the stored `{key: folded}` map read and written with try/catch
  (`tt.home.groups.<username>`), `isFolded(key, default)`, `set(keys, folded)`; Collapse all / Expand all
  call `set` with every shown group's key.
- `MyTasks.tsx`: `Group` takes `id`, `count`, `folded`, `onToggle`; its `h3` holds one button (chevron
  rotating, title, `· n`, `aria-expanded`, `aria-controls`, `max-md:min-h-11`); the `ul` has `hidden` when
  folded; a group over `PAGE = 5` rows renders 5 and a "Show N more" button row (local state per group key).
  Defaults: `due:Later` and `due:No due date` fold when `shown.length > LONG = 15`. With `attention` on,
  nothing is folded (the stored map is untouched).

## Rejected alternatives
- A row of three: each card too narrow beside a 360px side column (D2).
- A grid that follows only the viewport (`min-[1300px]:grid-cols-2`): the main column's width also depends on the sidebar being open or a rail, so the container decides.
- A `card` prop on `Block` keeping the unboxed style for My projects: two styles for one component; every block on Home is now a card.
- Hiding the empty chart only on phones: the same empty space shows on desktop.
- A max height with a scroll box for My tasks (D12): two scrolling areas with sticky headings; folding does the job.
- Folds in the URL: they are a lasting preference, not "what I am looking at" (TT-057's rule puts those in `localStorage`).
- Storing "Show more": it is a momentary look, like Recent activity's.
