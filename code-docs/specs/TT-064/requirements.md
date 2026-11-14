---
title: "Requirements: TT-064"
summary: "Requirements of TT-064: Highlights of my open tasks; The column picker knows the column rules; To do block and 11 more."
type: "spec"
status: "done"
tags: ["spec", "tt-064"]
aliases: ["TT-064"]
related: []
updated: 2026-11-07
---

# Requirements: TT-064

_EARS wording. Status: G2 approved by the main session on the maintainer's behalf (delegation, 2026-11-07). Total: 14 requirements._

### REQ-TT-064-01: Highlights of my open tasks
- **Statement:** WHEN a person asks for `GET /api/me/home` with a time zone, the system shall return, from the open tasks `GET /api/me/tasks` lists for them, the tasks that are overdue, due today, due in the next 7 days, in progress, blocked and blocking, on that time zone's day, each with its key, title, due date, project slug and board slug.
- **Type:** functional
- **Source:** ticket "To do / Highlights"; scope D11
- **Acceptance criteria:**
  - A task due yesterday is overdue, today is due today, in 3 days is due this week; a task outside its board's first column is in progress; a task with an open blocker is blocked and the blocker (when mine) is blocking.
  - Done tasks, tasks of others and tasks in projects I cannot see never appear.

### REQ-TT-064-02: The column picker knows the column rules
- **Statement:** WHEN a person asks for `GET /api/me/tasks`, the system shall set on each task the columns of its board it may not enter for that person, with the reasons, as the board view does.
- **Type:** functional
- **Source:** scope D5, D16
- **Acceptance criteria:**
  - With "assignee required" on Done, an unassigned personal task lists Done as refused, with the rule's reason.

### REQ-TT-064-03: To do block
- **Statement:** WHILE Home is shown, the UI shall show a To do block with the highlights and My work's list (assigned tasks plus personal tasks, grouped by project and board or by due date, the Show and filter controls in the URL, a column picker that marks refused columns and moves the task on its own board, the task's dialog in place via `?task=`, and "New personal task").
- **Type:** functional (UI)
- **Source:** scope D5
- **Acceptance criteria:**
  - Everything the old My work test checked still holds on `/`; a highlight links to the task on its board.

### REQ-TT-064-04: One card per project I am a member of
- **Statement:** WHEN a person asks for `GET /api/me/home`, the system shall return one card per non-archived project in which they hold a membership and that they can see, with its id, slug, key, name, colour, the person's role, its open tasks, the open tasks assigned to the person and its first board's slug, and no card for a personal project or for projects seen only through an application role.
- **Type:** functional, security
- **Source:** ticket "My projects"; scope D9
- **Acceptance criteria:**
  - An editor gets a card for their project with role `editor`; an outsider and an application auditor without membership get none; nobody gets a card for a personal project.

### REQ-TT-064-05: Analytics numbers for project admins only
- **Statement:** WHILE the person is admin of a project, the system shall add to its card the throughput, overdue and WIP numbers that Analytics computes for that project with its default filters, and IF the person is not its admin THEN the card shall carry no numbers.
- **Type:** functional, security
- **Source:** ticket "My projects"; scope D10; TT-036
- **Acceptance criteria:**
  - The admin's numbers equal `GET /analytics`'s `throughput.total`, `overdue.count`, `wip.total` and `wip.over_limit_count`; an editor's and a reviewer's card has `kpis: null`.

### REQ-TT-064-06: What changed since my last visit
- **Statement:** WHEN a person loads a board of a project in the app, the system shall record that time as their last visit to the project, and WHEN they ask for `GET /api/me/home` the card shall give that time and the number of task history rows of the project made after it, other than their own changes in the app.
- **Type:** functional
- **Source:** ticket "My projects"; scope D6, D7, D8
- **Acceptance criteria:**
  - Never visited: `last_seen` and `changed` are null; after a visit, another person's update counts 1 and the person's own does not; a board read with a personal token records no visit; the preferences API still answers only theme and mode.

### REQ-TT-064-07: Recent changes on my tasks
- **Statement:** WHEN a person asks for `GET /api/me/home`, the system shall return the 10 latest task history rows of the tasks assigned to them or created by them, in projects they can see now, other than their own changes in the app, each with its sentence, actor, time and task.
- **Type:** functional, security
- **Source:** ticket "Recent activity"; scope D12
- **Acceptance criteria:**
  - Another person's move of my task is listed as "Moved from … to …"; a change to a task I neither own nor created is not; after losing access to the project nothing of it is listed.

### REQ-TT-064-08: Mentions on Home
- **Statement:** WHEN a person asks for `GET /api/me/home`, the system shall return their 5 latest mention notifications as `GET /api/me/notifications` gives them.
- **Type:** functional, security
- **Source:** ticket "Recent activity"; scope D13
- **Acceptance criteria:**
  - A mention of me is listed; another person's notifications never are.

### REQ-TT-064-09: Claude reads Home
- **Statement:** WHEN Claude calls `get_home`, the system shall return the token owner's Home as REQ-TT-064-01, -04 to -08 describe, and record no visit.
- **Type:** functional
- **Source:** ticket "MCP"
- **Acceptance criteria:**
  - The tool's highlights and projects equal the REST answer for the same person.

### REQ-TT-064-10: `/` is Home
- **Statement:** WHEN a signed-in person opens `/`, the UI shall show Home with the To do, My projects and Recent activity blocks in a fixed order, where each project card links to its board and each change, mention and recently opened task links to the task on its board.
- **Type:** functional (UI)
- **Source:** D1, D2, D3
- **Acceptance criteria:**
  - `/` stays on `/` (no redirect to a board); clicking a card opens the project's board; a change opens the task's dialog on its board.

### REQ-TT-064-11: Home in the sidebar and ⌘K
- **Statement:** WHILE a person is signed in, the sidebar's Workspace shall list Home, Personal, All ideas and Claude sessions, with Home first and an icon-only form in the collapsed rail and the phone menu, and ⌘K shall offer the page "Home" instead of "My work".
- **Type:** functional (UI)
- **Source:** D4, D5
- **Acceptance criteria:**
  - No "My work" link anywhere; the collapsed rail's Home icon opens `/`.

### REQ-TT-064-12: Old My work links still work
- **Statement:** WHEN someone opens `/me` with any query, the UI shall replace the address with `/` and the same query.
- **Type:** functional (UI)
- **Source:** D5; TT-057
- **Acceptance criteria:**
  - `/me?task=<id>&group=due` shows Home grouped by due date with that task's dialog open.

### REQ-TT-064-13: No projects yet
- **Statement:** IF a person is a member of no project, THEN the My projects block shall say so, and offer "Create a project" only to application admins.
- **Type:** functional (UI)
- **Source:** ticket "No projects"
- **Acceptance criteria:**
  - A new account sees the empty state without a button; the To do block still offers "New personal task".

### REQ-TT-064-14: Home on a phone
- **Statement:** WHILE the viewport is narrower than 768px, the UI shall stack Home's blocks in one column without scrolling the page sideways.
- **Type:** functional (UI)
- **Source:** ticket "Phone"; TT-052
- **Acceptance criteria:**
  - The phone page-frame check passes for `/`; the blocks are one above the other.
