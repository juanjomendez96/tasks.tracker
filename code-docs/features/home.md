---
title: "Home"
summary: "The landing page after sign-in: needs-attention tiles, My tasks, My projects, My numbers, Ideas and Claude, and Recent activity, all about the signed-in person."
type: "feature"
tags: ["feature", "home"]
aliases: ["TT-064", "TT-065", "TT-066", "TT-068"]
related: ["[[features/assignee-and-personal-projects]]", "[[features/analytics]]", "[[features/claude-sessions]]", "[[svc-home]]", "[[svc-my_work]]", "[[svc-analytics]]", "[[svc-notifications]]", "[[ui-home]]"]
source: ["backend/app/services/home.py", "backend/app/services/my_work.py", "frontend/src/features/home/Home.tsx", "frontend/src/features/home/MyTasks.tsx", "frontend/src/features/home/Attention.tsx", "frontend/src/features/home/groups.ts"]
updated: 2026-11-14
---

# Home

## What it does

![Home with My tasks and the side column](../assets/home.png)

**Home** (`/`, sidebar → **Home**, first in Workspace) shows all of your work at a glance. It greets you
with today's date and has **New personal task** and **New idea** at the top right. Then, from top to
bottom:

- **Needs attention**: five tiles with how many of your open tasks are overdue, due today, due this week,
  in progress or blocked. Click a tile to see only those tasks below (the link keeps it); click it again
  to see everything.
- **My tasks**: every task assigned to you on a board you can see, plus your personal tasks, one row each
  (priority, key, title, due date, assignee and the column on the right), grouped by project and board or
  by due date (overdue, today, this week, later, no date). Done tasks show when you ask for them. The
  board's filters are behind one **Filters** button, which says how many are on; they stay in the URL.
  Click a row to open the usual dialog; change its column with the picker on the right (only where you
  may edit; columns a rule refuses say **not allowed**). Click a group's heading to fold it to one line
  with its count, or use **Collapse all** / **Expand all**; a group shows 5 tasks, then **Show N more**.
  Grouped by due date, a long list starts with Later and No due date folded. This browser remembers what
  you folded; a tile above opens the groups it needs.

Under My tasks, three cards (side by side on a wide screen):

- **My numbers**: only yours, never compared with anyone. Tasks assigned to you that you finished (first
  moved into a done column) this week and in each of the 4 weeks before, as small bars; your lead time
  over the last 30 days (median and 85th percentile, as Analytics computes it); and your ideas turned
  into tasks in the last 30 days, with how many of their tasks are done. Click any of them to see the
  list behind the number. With nothing finished in 5 weeks, the bars are one line that says so.
- **Ideas and Claude**: your newest open ideas (new or exploring) with their status and number, each
  opening the idea, and **All my ideas**; then what Claude is running for you now: your open sessions and
  their agents, with project, branch and how long they have run, linking to Claude sessions.
- **Recent activity**: the latest changes others made to tasks assigned to you or created by you and the
  comments that mention you, on one timeline (5, then **Show more**), and the tasks you opened last in
  this browser.

Beside My tasks on a wide screen (at the bottom below 1100px):

- **My projects**: one row per project you are a member of, with your role, its open tasks, the ones
  assigned to you, and how many task changes others made since you last opened one of its boards.
  Project admins also see Analytics' done (30 days), overdue and columns over their WIP limit on the same
  line. The row opens the project's board.

Home replaced My work: old `/me` links open Home with the same task and grouping. Claude's `get_home` gives
the same summary (numbers, ideas and sessions included) and `list_my_tasks` the My tasks list.

## How it works

- **Read only.** [`home`](../modules/svc-home.md) (`GET /api/me/home`, MCP `get_home`) reuses what exists: My work's open tasks, Analytics' own lists for an admin's numbers and for my numbers (`analytics.load`, the loader without the admin check, on only my assigned tasks), the task history's sentences, the notifications list and the ideas and sessions lists. Nothing is recomputed.
- **Layout.** Fixed: greeting; the Needs attention strip (`Attention.tsx`, 5 tiles from `home._highlights`; a tile toggles `attention=<kind>` in the URL); My tasks (`MyTasks.tsx`); three cards (My numbers, Ideas and Claude, Recent activity); and from 1100px a side column holding My projects. Phones follow the one-column layout.
- **My tasks.** Grouping by project and board or by due date, filters behind one `FilterBar compact` button, and `?task=` in the URL. A group heading is a button that folds it; folds are a per-person preference in guarded `localStorage` (`features/home/groups.ts`, `tt.home.groups.<username>`), and while an `attention=` tile is on every group is open without touching what is stored.
- **Visits.** A visit is `boards.board_view` with channel `ui` (`home.record_visit`, one SQL `jsonb` merge into `users.preferences.last_seen`). MCP and tokens never record one. My own app changes are not "changes"; Claude's on my behalf are.
- **My numbers.** Only my own, never compared: first-done entries per week, lead time over 30 days, ideas promoted in 30 days; each number opens its list (`numbers=` in the URL).
- **Ideas and Claude, Recent activity.** The first 5 open ideas I invented and my own open sessions (even for an application admin); the latest 10 history rows by others on my tasks plus the 5 latest mentions, on one timeline.
- **Replaced My work.** `/` always opens Home; `/me` redirects to `/` keeping its query (`MeRedirect`).

## Source and tests

Source:

- [`backend/app/services/home.py`](../../backend/app/services/home.py)
- [`backend/app/services/my_work.py`](../../backend/app/services/my_work.py)
- [`frontend/src/features/home/Home.tsx`](../../frontend/src/features/home/Home.tsx)
- [`frontend/src/features/home/MyTasks.tsx`](../../frontend/src/features/home/MyTasks.tsx)
- [`frontend/src/features/home/Attention.tsx`](../../frontend/src/features/home/Attention.tsx)
- [`frontend/src/features/home/groups.ts`](../../frontend/src/features/home/groups.ts)

Module pages: [home](../modules/svc-home.md), [my_work](../modules/svc-my_work.md), [analytics](../modules/svc-analytics.md), [notifications](../modules/svc-notifications.md), [ui home](../modules/ui-home.md).

Interfaces:

- [REST API reference](../api/rest.md)
- MCP tools: the *Tasks* section of [mcp-tools](../mcp-tools.md)

Tests:

- [`backend/tests/test_home.py`](../../backend/tests/test_home.py)
- [`backend/tests/test_home_blocks.py`](../../backend/tests/test_home_blocks.py)
- [`backend/tests/test_my_work.py`](../../backend/tests/test_my_work.py)
- [`e2e/tests/home.spec.ts`](../../e2e/tests/home.spec.ts)
- [`e2e/tests/home-groups.spec.ts`](../../e2e/tests/home-groups.spec.ts)

See also: [assignee-and-personal-projects](assignee-and-personal-projects.md), [analytics](analytics.md), [claude-sessions](claude-sessions.md).
