---
title: "Requirements: TT-041"
summary: "Requirements of TT-041: One assignee, only someone who may write on the board; Each assignment is in the history; An assignee who loses access stays assigned and 13 more."
type: "spec"
status: "done"
tags: ["spec", "tt-041"]
aliases: ["TT-041"]
related: []
updated: 2026-11-07
---

# Requirements: TT-041

_EARS wording. Status: G2 approved by the main session on the maintainer's behalf on 2026-11-07. Total: 16 requirements._

### REQ-TT-041-01: One assignee, only someone who may write on the board
- **Statement:** WHEN a task is created or updated with an assignee, the system shall store it only if that person has an enabled account and may write on the task's board (editor or admin there, after board overrides; the owner on a personal project), and otherwise shall refuse with 422 and one message that does not say whether the account exists.
- **Type:** functional, security
- **Source:** ticket §1; scope D1, D12
- **Acceptance criteria:**
  - `PATCH /api/tasks/{id}` with `assignee_id` of an editor sets it; `null` clears it; `POST /api/tasks` takes it too.
  - A reviewer, an auditor, a non-member, a disabled user, an unknown id, and anyone but the owner on a personal project are refused with the same message.
  - A board override of `reviewer` on that board makes a project editor not assignable there.

### REQ-TT-041-02: Each assignment is in the history
- **Statement:** WHEN a task's assignee really changes, the system shall add one `assigned` activity row that the history reads as "Assigned to <username>" or "Unassigned", and publish `task.updated` for the task's project.
- **Type:** functional
- **Source:** ticket §1; scope D12
- **Acceptance criteria:**
  - Assigning, re-assigning and unassigning each add one row; sending the same assignee again adds none.

### REQ-TT-041-03: An assignee who loses access stays assigned
- **Statement:** WHILE a task's assignee can no longer see the task's project (removed from it, or disabled), the system shall keep the assignee and return `assignee_access: false` with the task.
- **Type:** functional
- **Source:** ticket §1; scope D2
- **Acceptance criteria:**
  - After the assignee is removed from the project, `GET /api/tasks/{id}` and the board view still name them, with `assignee_access` false; while they are a member it is true.

### REQ-TT-041-04: Who can be assigned on a board
- **Statement:** WHEN a person who can read a board asks for its assignee candidates, the system shall list exactly the enabled people REQ-TT-041-01 would accept there, by username.
- **Type:** functional
- **Source:** ticket §1 (picker); scope D13
- **Acceptance criteria:**
  - `GET /api/boards/{id}/assignees` lists editors and admins, not reviewers, auditors or disabled people; on a personal board only the owner; for someone who cannot see the board, 404.

### REQ-TT-041-05: Claude assigns and searches by assignee
- **Statement:** WHEN Claude passes `assignee` to `create_task` or `update_task` (a username, `"me"`, or `""` to clear) or to `search_tasks` (a username, `"me"` or `"none"`), the system shall apply the same rule as REQ-TT-041-01 and filter by it.
- **Type:** functional
- **Source:** ticket §1 MCP
- **Acceptance criteria:**
  - MCP assign, `"me"`, clear and refusal behave as the REST API; `search_tasks(assignee="me")` returns only the caller's tasks, `"none"` only unassigned ones.

### REQ-TT-041-06: Board filter and card badge
- **Statement:** WHERE a board is filtered by `assignee` (`me`, a username or `none`), the board shall show only matching tasks, keep the filter in the URL and in saved views, and each assigned card shall show its assignee's initials.
- **Type:** functional (UI)
- **Source:** ticket §1 Card, Filters
- **Acceptance criteria:**
  - `?assignee=me` shows only my tasks and survives a reload; a saved view stores and restores it; a card has `Assigned to <username>`.

### REQ-TT-041-07: The dialog's assignee picker
- **Statement:** WHEN a person opens a task, the dialog's Properties shall show an `Assignee` picker that lists the board's assignee candidates and "Unassigned", saves each change as one `PATCH`, and marks an assignee without access as "no access".
- **Type:** functional (UI)
- **Source:** ticket §1 Dialog
- **Acceptance criteria:**
  - Picking a person shows them on the card and in the history; "Unassigned" clears it.

### REQ-TT-041-08: Each person's personal project
- **Statement:** WHEN a person first opens My work or their Personal board, or names the project `personal` (REST or MCP), the system shall give them their own personal project, creating it once with the name "Personal", a key derived from their username, the slug `personal-<username>`, one board with the default columns, and the person as its only project admin.
- **Type:** functional
- **Source:** ticket §2; scope D3, D4, D8, D9, D11
- **Acceptance criteria:**
  - `GET /api/me/personal` creates it on the first call and returns the same project afterwards; two people get two projects; a username clash on the key adds a number.
  - `GET /api/projects/personal` and MCP `get_board(project="personal")` reach the caller's own; a normal project cannot get the slug `personal`.
  - The owner manages columns, fields, tags, canvas, analytics and scheduled reports there (a report runs as the owner and is not paused).

### REQ-TT-041-09: Nobody else can see a personal project
- **Statement:** WHILE a project is someone's personal project, the system shall treat it as not existing (404, or absent from lists) for every other person, including application admins and application auditors, on every REST route and MCP tool: project, boards and board view, tasks by id or key, search, ideas, canvas, roadmap, milestones, activity, analytics, export, scheduled reports, sessions, members, member candidates and the Users page's project access list.
- **Type:** security
- **Source:** ticket §2 Access; RISK-TT-041-01 control
- **Acceptance criteria:**
  - For an application admin, an application auditor and an editor of other projects: each route and tool answers 404 / not found, and the project is not in `GET /api/projects`, `GET /api/boards`, `GET /api/projects/access`, search results, `list_ideas` or `list_sessions`.

### REQ-TT-041-10: Live events stay with the owner
- **Statement:** WHEN something changes in a personal project, the live event stream shall deliver the event to its owner only.
- **Type:** security
- **Source:** ticket §2, Dependencies; RISK-TT-041-01 control
- **Acceptance criteria:**
  - `permissions.can_see` is true for the owner and false for an application admin, an application auditor and anyone else.

### REQ-TT-041-11: What a personal project cannot do
- **Statement:** IF anyone tries to add, change or remove members or board roles of a personal project, delete it, archive it or read its People analytics, THEN the system shall refuse (422 for the owner, 404 for others, 404 for People), and shall never give a personal project to anyone else by granting admin rights.
- **Type:** security
- **Source:** ticket §2 "switched off"; scope D5, D8, D10
- **Acceptance criteria:**
  - Members and board-member writes, `DELETE /api/projects/{id}` and `archived: true` are refused for the owner and 404 for an application admin; People is 404 for the owner.
  - The first admin's "admin of every project" grant skips personal projects; an idea cannot be promoted onto a personal board from another project and a link cannot join two projects (as before).

### REQ-TT-041-12: My work lists what is mine
- **Statement:** WHEN a person asks for their work, the system shall return the tasks assigned to them in projects they can see right now plus the tasks of their personal project, filtered by `status` (`open` default, `done`, `all`), `project` and `due`, with each board's columns and whether they may write there.
- **Type:** functional, security
- **Source:** ticket §3 Backend; scope D14
- **Acceptance criteria:**
  - `GET /api/me/tasks` returns exactly those tasks with link, blocked and subtask annotations; another person's tasks never appear.
  - After the person is removed from a project, its tasks are gone from the next answer.
  - A reviewer's board is listed with `can_write: false`.

### REQ-TT-041-13: Claude lists my work
- **Statement:** WHEN Claude calls `list_my_tasks`, the system shall return the same tasks as REQ-TT-041-12 for the token's owner, each with its project, board and column names.
- **Type:** functional
- **Source:** ticket §3 MCP
- **Acceptance criteria:**
  - `list_my_tasks()` and `list_my_tasks(status="done")` match the REST answer.

### REQ-TT-041-14: The My work page
- **Statement:** WHEN a person opens `/me`, the page shall show their work grouped by project then board (or by due date with the toggle), hide done tasks unless asked, filter with the board's filters kept in the URL, open a card in the usual task dialog, move a card only between its own board's columns (not offered where the person cannot write), add a personal task, and refresh on live events.
- **Type:** functional (UI)
- **Source:** ticket §3 UI; scope D6
- **Acceptance criteria:**
  - Groups by project and board; `group=due` groups as Overdue, This week, Later, No due date.
  - A card's column picker moves it; a reviewer's card has no picker; "New personal task" adds a task to the personal project's first column.

### REQ-TT-041-15: Sidebar entries
- **Statement:** The sidebar shall offer "My work" and "Personal" (icon only on the collapsed rail), and shall not list the personal project among the projects or open it as the home page.
- **Type:** functional (UI)
- **Source:** ticket §2 Sidebar, §3 Route
- **Acceptance criteria:**
  - "Personal" opens the personal board; "Projects" does not list it.

### REQ-TT-041-16: Documentation
- **Statement:** CLAUDE.md, `docs/data-model.md`, `docs/architecture.md` and `docs/mcp-tools.md` shall describe the assignee, the personal project's access rule and My work.
- **Type:** documentation
- **Source:** AGENTS.md definition of done
- **Acceptance criteria:**
  - Every new tool and argument has its row in `docs/mcp-tools.md` (checked by `tests/test_docs_mcp_tools.py`).
