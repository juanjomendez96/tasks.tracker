---
title: "Scope: TT-064 Home: one page with all of my work at a glance"
summary: "Change type: new behaviour, released as fix: (patch) per the maintainer's standing rule. Ticket: TT-064 (from idea #472). Status: G1 approved by the main session on the maintainer's behalf (delegation, 2026-11-07); see log.md."
type: "spec"
status: "done"
tags: ["spec", "tt-064"]
aliases: ["TT-064"]
related: []
updated: 2026-11-07
---

# Scope: TT-064 Home: one page with all of my work at a glance

_Change type: new behaviour, released as `fix:` (patch) per the maintainer's standing rule. Ticket: TT-064
(from idea #472). Status: G1 approved by the main session on the maintainer's behalf (delegation,
2026-11-07); see log.md._

## Goal
`/` becomes **Home**: one page that sums up my work across every project I can see, including everything
My work showed. It has three blocks in a fixed layout: **To do** (My work's list, with highlights at the
top), **My projects** (one card per project I am a member of) and **Recent activity** (changes on my tasks,
mentions, recently opened). Every block links to the place where the work happens. Home replaces My work.

## Decisions (maintainer, binding)
| # | Decision |
|---|---|
| D1 | `/` always opens Home. The redirect to the first project's board is removed; no setting. |
| D2 | First version: To do, My projects, Recent activity. My numbers and Ideas/Claude come later. |
| D3 | The layout is fixed: blocks cannot be hidden or reordered. |
| D4 | A "Home" entry at the top of the sidebar's Workspace, with an icon for the collapsed rail and the phone menu. |
| D5 | Home replaces My work: the "My work" entry and page are removed; Workspace is Home, Personal, All ideas, Claude sessions; `/me` redirects to `/` keeping its query; `GET /api/me/tasks` and MCP `list_my_tasks` stay. |

## Decisions taken at G1 (by the building agent, approved with the scope)
| # | Question | Decision |
|---|---|---|
| D6 | Where "my last visit" is stored | A `last_seen` map in `users.preferences` (`{project id: time}`), written with one atomic SQL `jsonb` merge. No migration, no table. `GET`/`PATCH /api/me/preferences` neither show nor accept it. |
| D7 | What counts as a visit | Loading any board of the project in the app (`GET /api/projects/{ref}/boards/{board}` with a browser session, channel `ui`). Claude and personal tokens reading a board do not count: the person did not look. |
| D8 | What "changed since my last visit" counts | Task history rows (`activity_log`, entity `task`) of the project's tasks after the last visit, except changes I made myself in the app or with my token as a person (Claude's changes count). Never visited: no number, the card says "Not opened yet". |
| D9 | Which projects get a card | Projects I hold a membership in (any role), not archived. The personal project gets none (its tasks are in To do); an application auditor's read access without a membership gives no cards. |
| D10 | The admin numbers | From Analytics' own lists with Analytics' defaults (30 days, whole project, the caller's time zone): throughput (`throughput_items`), overdue (`overdue_tasks`), WIP (`_wip`: total and columns over their limit). WIP's total is the card's open count (both are `open_tasks`), so the card shows Open once and adds the columns over their limit. |
| D11 | Highlights | From My work's open tasks, on the caller's local day (`tz`, as Analytics): overdue, due today, due in the next 7 days, in progress (open and outside the board's first column, Analytics' `in_progress` rule), blocked (an open task blocks it) and blocking (it blocks an open task). |
| D12 | Recent changes | The 10 latest task history rows on tasks assigned to me or created by me (their `created` row is mine), in projects I can see now, my own app changes left out (as D8), worded as the task's history. |
| D13 | Mentions | The 5 latest `mention` notifications (TT-059's `list_mine`, so lost access stays hidden). |
| D14 | Recently opened | `lib/recent.ts` (the ⌘K Recent list), read in the browser; not in the API or MCP. |
| D15 | My work's tests | The backend tests of `GET /api/me/tasks` stay in `test_my_work.py` (the endpoint stays); the e2e file `my-work.spec.ts` becomes `home.spec.ts`. |
| D16 | Column picker | `GET /api/me/tasks` now sets each task's `refused` (as its board does), so the To do picker marks refused columns "(not allowed)". |

## In scope
- `services/home.py` and `GET /api/me/home?tz=` (`HomeOut`); visits recorded by `boards.board_view`.
- `my_work.list_my_tasks` sets `refused`.
- MCP `get_home`, coverage entry, `docs/mcp-tools.md` row.
- UI: `features/home/` (Home page with To do, My projects, Recent activity), `/me` redirect, sidebar Home
  entry (My work removed), ⌘K page "Home", no-projects empty states, phone layout.
- Old My work page deleted; tests moved; CLAUDE.md, README and docs updated.

## Out of scope
My numbers; Ideas and Claude sessions blocks; hiding or reordering blocks; a setting to land on a board;
marking a project as seen without opening a board; a list of the changes inside the card (the card links
to the board); recently opened on the server; a "mark all seen" button.

## Affected software items
| Item | Safety class | How it is affected |
|---|---|---|
| Backend API (`services/home.py`, `my_work.py`, `boards.py`, `tasks.py`, `api/me.py`, `schemas.py`) | A | New read-only service and route; visits written on a board view. |
| MCP server | A | New `get_home`. |
| Frontend (`App.tsx`, `features/home/*`, `features/me/*`, `Sidebar.tsx`, `CommandPalette.tsx`, `lib/*`) | A | New page, sidebar entry, redirect. |
| Database | A | None (no migration; `users.preferences` JSONB gains a key). |

## Regulatory impact screen
| Question | Answer | Notes |
|---|---|---|
| Can this change affect patient safety or a clinical output? (ISO 14971) | no | Not a medical device. |
| Does it change how personal or health data is collected, stored, shared or deleted? (GDPR) | yes | The time of each person's last visit to each project is stored on their account (D6). |
| Does it touch authentication, authorization, secrets, network exposure or logging? (ISO 27001) | yes | A new read endpoint that gathers several projects: access through `permissions.visible_clause`, admin-only numbers (TT-036). |
| Does it create, change or delete a GxP record or its audit trail? (ALCOA+) | no | The activity log is only read. |
| Does it add or update third-party software (SOUP)? (IEC 62304) | no | |
| Does it change user-facing behavior, labeling or instructions for use? | yes | New Home page, My work removed; docs updated. |

## Safety impact
None (class A).
