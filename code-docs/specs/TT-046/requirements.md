---
title: "Requirements: TT-046"
summary: "Requirements of TT-046: Search returns only what the person can see; Task keys in common spellings; Matching while typing and 6 more."
type: "spec"
status: "done"
tags: ["spec", "tt-046"]
aliases: ["TT-046"]
related: []
updated: 2026-11-07
---

# Requirements: TT-046

_EARS wording. Status: G2 approved by the main session on the maintainer's behalf (delegation, 2026-11-07). Total: 9 requirements._

### REQ-TT-046-01: Search returns only what the person can see
- **Statement:** WHEN a signed-in person calls `GET /api/search`, the system shall return only tasks and ideas of non-archived projects selected by `permissions.visible_clause` for that person.
- **Type:** security
- **Source:** ticket, Access; scope D10
- **Acceptance criteria:**
  - A non-member of a project gets nothing from it; a project admin, editor, reviewer and auditor member get its matches.
  - An application auditor gets the matches of every project except other people's personal projects.
  - A member whose role on one board is overridden still finds that board's tasks.
  - The owner finds the tasks and ideas of their personal project; nobody else does, application admins and auditors included.
  - Archived projects give nothing.

### REQ-TT-046-02: Task keys in common spellings
- **Statement:** WHEN `q` is a task key written `TT-31`, `tt-031` or `tt031`, or WHEN `q` is a bare number and `project` names a project the person can see, the system shall return that task (if visible) as the first task.
- **Type:** functional
- **Source:** ticket, Matching; scope D5, D12, D15
- **Acceptance criteria:**
  - `TT-31`, `tt-031`, `tt031` and `31` with the project hint each put task 31 first.
  - A bare number without a project hint is not a key.
  - `TT-99999999999` returns 200 and no key match.

### REQ-TT-046-03: Matching while typing
- **Statement:** WHEN `q` holds words, the system shall match a task whose title, description or output contains every word, the last one as a prefix, or whose title contains `q` ignoring case; and an idea whose title does the same.
- **Type:** functional
- **Source:** ticket, Matching; scope D4
- **Acceptance criteria:**
  - "webho" finds "Retry webhooks"; "hook" finds it through the title fallback; a word only in the description finds the task.
  - An idea is found by the start of a title word.
  - Text with tsquery syntax (`a:* & !(`) returns 200; an empty or blank `q` returns empty lists.

### REQ-TT-046-04: Ranking
- **Statement:** The system shall order tasks by key match, then tasks of the `project` hint, then title match, then text rank, then most recently updated; and ideas by the `project` hint, then most recently created.
- **Type:** functional
- **Source:** ticket, Speed; scope D6, D11
- **Acceptance criteria:**
  - A key match comes before a task whose title contains the same text.
  - With the hint, a task of the hinted project comes before an equal match elsewhere.
  - A hint naming a project the person cannot see gives the same answer as no hint.

### REQ-TT-046-05: Result rows
- **Statement:** The system shall return at most `limit` (default 5, 1 to 20) tasks and ideas, each task with id, key, title, project id, slug and name, board slug and name, column name, priority, blocked and done, and each idea with id, title, project id, slug and name and status.
- **Type:** functional
- **Source:** ticket, Backend; scope D3
- **Acceptance criteria:**
  - Six matches with the default limit give five; `limit=21` is 422.
  - A task in a done column has `done: true`; a task blocked by an open task has `blocked: true`.

### REQ-TT-046-06: Indexed text search
- **Statement:** The system shall keep a GIN index on `to_tsvector('simple', title || ' ' || description || ' ' || output)` of tasks, and task text search shall use that same expression.
- **Type:** performance
- **Source:** ticket, Speed; scope D7
- **Acceptance criteria:**
  - With sequential scans disabled, the plan of the search query uses `ix_tasks_search`.
  - Migration `0020_task_search_index` creates and drops the index.

### REQ-TT-046-07: Palette finds and opens tasks and ideas
- **Statement:** WHEN the person types 2 or more characters (or a number) in the ⌘K palette, the palette shall show the server's Tasks and Ideas groups and the matching Boards and projects and Pages, each at most 5 rows, and Enter on a task shall open its dialog on its board, and Enter on an idea shall open the idea.
- **Type:** functional
- **Source:** ticket, What the palette shows; scope D3, D14
- **Acceptance criteria:**
  - Part of a seeded task's title, then Enter: the task dialog is open on `/p/<slug>/b/<board>`.
  - The task's key: it is the first result.
  - Part of an idea's title, then Enter: the idea dialog is open.
  - A person without access to the project finds nothing from it.

### REQ-TT-046-08: Keyboard, empty input and Recent
- **Statement:** The palette shall work with the keyboard only (⌘K/Ctrl+K, arrows, Enter, Esc), also with the sidebar collapsed, and WHEN the input is empty it shall list Recent (the last 5 task dialogs this account opened in this browser, stored per account, every storage access guarded) above the navigation.
- **Type:** usability
- **Source:** ticket, What the palette shows; scope D13
- **Acceptance criteria:**
  - Arrow keys move the selection and Enter opens it; Esc closes the palette.
  - After opening a task's dialog, the empty palette lists it under Recent; another account in the same browser does not see it.

### REQ-TT-046-09: Pages only where the person may go
- **Statement:** The palette shall list Analytics and Roadmap only for projects where the person is project admin, Users only for application admins, Security events only for application admins and auditors, and My work, All ideas, Claude sessions and each visible project's Ideas, Canvas and Settings for everyone.
- **Type:** security
- **Source:** ticket, Pages; scope D8; TT-036
- **Acceptance criteria:**
  - A project admin typing "roadmap" sees the project's Roadmap; a member who is not admin does not.
