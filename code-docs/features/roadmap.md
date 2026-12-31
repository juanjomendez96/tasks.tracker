---
title: "Roadmap and milestones"
summary: "A read-only timeline of dated tasks by board lane, with blocking arrows and milestones, covering every dated task; milestones are project-admin only."
type: "feature"
tags: ["feature", "roadmap", "milestones"]
aliases: ["TT-017", "TT-029", "TT-037", "TT-060", "TT-073"]
related: ["[[features/analytics]]", "[[features/tasks]]", "[[svc-roadmap]]", "[[svc-milestones]]", "[[svc-dates]]", "[[ui-roadmap]]", "[[0006-use-apache-echarts-for-charts]]"]
source: ["backend/app/services/roadmap.py", "backend/app/services/milestones.py", "backend/app/api/roadmap.py", "backend/app/api/milestones.py", "frontend/src/features/roadmap/Timeline.tsx", "frontend/src/features/roadmap/model.ts"]
updated: 2026-11-14
---

# Roadmap and milestones

## What it does

![The roadmap timeline](../assets/roadmap.png)

Each project has a **Roadmap** tab. Only project admins see it, and the API refuses everyone else. It
shows the planned work on a timeline:

- **Lanes**: one lane per board. A task with a due date is a bar from its start date (or the day it was
  created, when it has none) to its due date. Done tasks are faded. Inside a lane the rows go by start,
  earliest at the top (then due date, then board order); a subtask stays right under its parent.
- **Status colours**: a bar has its column's colour, never its priority's. A column without its own
  colour gets one by its place on the board: grey for the first column, green for a done column, and a
  distinct colour for each column between. The legend above the timeline lists the statuses drawn.
- **Hover box**: rest the pointer on a bar, or on its row in the list (or reach the row with the
  keyboard), to see its key, title, status, priority, dates, milestone, board and flags (overdue,
  starts before a blocker is finished, done).
- **Today line**: a vertical line at today's date. An overdue task has a warning segment from its due
  date to that line.
- **Filters**: a board, a tag and a milestone (or "No milestone"), kept in the URL.
- **Zoom**: day, week, month or quarter. Days labels every day, so milestones a day apart stand apart.
- **Range**: the timeline reaches every dated task and milestone, however old or far ahead, with a margin
  before the first and after the last (one unit of the zoom, a week at Days). It opens around today, and
  **Today** above the timeline scrolls back there. Scroll with the wheel, the trackpad, the scrollbars or a
  swipe, or drag an empty part of the timeline. Clicking a task in the list, or reaching it with the
  keyboard, scrolls to its bar.
- **Milestones**: a marker at each target date, with the done and total count of its tasks. A milestone
  is late when its date has passed and tasks in it are still open. Select a milestone to highlight its
  tasks.
- **Dependencies**: a blocking link draws an arrow from the blocker to the blocked task. The arrow is a
  conflict when the blocker is due after the blocked task starts.
- **Unscheduled**: open tasks without a due date, urgent first. **Later**: open ideas (status new or
  exploring), best impact for least effort first.

Drag a bar to move it. Both dates move together, as one history entry. Drag a bar's end to change only
its due date. Drag a task from **Unscheduled** onto the timeline to give it a due date. Click a bar to
open its task dialog.

The board and tag filters and the zoom are in the URL, so a view can be linked.

## How it works

- **Service.** [`roadmap`](../modules/svc-roadmap.md) builds the plan for both the REST route and the MCP tool `get_roadmap` with a fixed number of queries: boards, columns, tasks, blocking links, ideas and milestones. It covers every dated task, however old or far ahead (TT-073); plan dates stay between 1900 and 2199 ([`dates`](../modules/svc-dates.md)). Inside each board lane rows go by the bar's start as drawn, then due date, then board order, with subtasks under their parent (TT-060).
- **Milestones.** [`milestones`](../modules/svc-milestones.md) are per project; a task has at most one; deleted milestones keep their tasks. Roadmap and milestone changes are project-admin only. `Task.start_date` and `Task.milestone` follow the click-to-edit pattern in the dialog.
- **Timeline.** One ECharts custom series (`CustomChart`, registered in `features/analytics/echarts.ts`). Zooms are day, week, month and quarter (`PX_PER_DAY` in `features/roadmap/model.ts`); a narrower window stretches to fill the box, a wider one scrolls; a canvas too large for the browser is drawn at ratio 1 (`pixelRatioFor`). The current period label stays whole beside the task rail while the timeline scrolls. Later labels move only as far as needed to avoid overlap. Label positions update in the redraw loop without rendering the whole timeline in React on each scroll frame.
- **Colours.** Bars are coloured by status, never priority (`statusColor` in `model.ts`). The hover box (`BarCard`, `role="tooltip"`) is DOM, not an ECharts tooltip.
- **Loading.** The page is a lazy chunk: `RoadmapRoute.tsx` starts its queries while the chunk loads, and `ProjectLayout` preloads the chunk in idle time for project admins.

## Source and tests

Source:

- [`backend/app/services/roadmap.py`](../../backend/app/services/roadmap.py)
- [`backend/app/services/milestones.py`](../../backend/app/services/milestones.py)
- [`backend/app/api/roadmap.py`](../../backend/app/api/roadmap.py)
- [`backend/app/api/milestones.py`](../../backend/app/api/milestones.py)
- [`frontend/src/features/roadmap/Timeline.tsx`](../../frontend/src/features/roadmap/Timeline.tsx)
- [`frontend/src/features/roadmap/model.ts`](../../frontend/src/features/roadmap/model.ts)

Module pages: [roadmap](../modules/svc-roadmap.md), [milestones](../modules/svc-milestones.md), [dates](../modules/svc-dates.md), [ui roadmap](../modules/ui-roadmap.md).

Interfaces:

- [REST API reference](../api/rest.md)
- MCP tools: the *Roadmap and milestones* section of [mcp-tools](../mcp-tools.md)

Tests:

- [`backend/tests/test_roadmap.py`](../../backend/tests/test_roadmap.py)
- [`backend/tests/test_roadmap_order.py`](../../backend/tests/test_roadmap_order.py)
- [`backend/tests/test_milestones.py`](../../backend/tests/test_milestones.py)
- [`backend/tests/test_date_range.py`](../../backend/tests/test_date_range.py)
- [`e2e/tests/roadmap.spec.ts`](../../e2e/tests/roadmap.spec.ts)
- [`e2e/tests/roadmap-days.spec.ts`](../../e2e/tests/roadmap-days.spec.ts)
- [`e2e/tests/roadmap-fill.spec.ts`](../../e2e/tests/roadmap-fill.spec.ts)
- [`e2e/tests/roadmap-model.spec.ts`](../../e2e/tests/roadmap-model.spec.ts)
- [`e2e/tests/roadmap-order.spec.ts`](../../e2e/tests/roadmap-order.spec.ts)
- [`e2e/tests/roadmap-range.spec.ts`](../../e2e/tests/roadmap-range.spec.ts)
- [`e2e/tests/phone/roadmap-range.spec.ts`](../../e2e/tests/phone/roadmap-range.spec.ts)
- [`e2e/tests/roadmap-status.spec.ts`](../../e2e/tests/roadmap-status.spec.ts)
- [`e2e/tests/milestone-filter.spec.ts`](../../e2e/tests/milestone-filter.spec.ts)

Decisions: [ADR-0006](../adr/0006-use-apache-echarts-for-charts.md).

See also: [analytics](analytics.md), [tasks](tasks.md).
