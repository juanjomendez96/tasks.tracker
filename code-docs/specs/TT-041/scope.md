---
title: "Scope: TT-041 Task assignee, a private personal project per person, and \"My work\""
summary: "Change type: new behaviour, released as fix: (patch) per the maintainer's standing rule. Ticket: TT-041. Status: G1 approved by the main session on the maintainer's behalf on 2026-11-07 (see log.md). One PR for the whole task."
type: "spec"
status: "done"
tags: ["spec", "tt-041"]
aliases: ["TT-041"]
related: []
updated: 2026-11-07
---

# Scope: TT-041 Task assignee, a private personal project per person, and "My work"

_Change type: new behaviour, released as `fix:` (patch) per the maintainer's standing rule. Ticket: TT-041.
Status: G1 approved by the main session on the maintainer's behalf on 2026-11-07 (see log.md)._
_One PR for the whole task (maintainer, 2026-11-07), not the four slices the ticket suggested._

## Goal
Every task can have one assignee. Each person has a private **Personal** project that only they can see,
and a **My work** page that lists their personal tasks and every task assigned to them on any board they
can see, with the usual dialog, moves and role checks. Claude can do the same over MCP.

## Decisions (the ticket's open points; the maintainer accepted every proposal on 2026-11-07)
| # | Question | Decision |
|---|---|---|
| D1 | Who can be assigned | Only people who may **write** on the task's board (editors and admins of that board, after board overrides), with an enabled account. Reviewers and auditors cannot. |
| D2 | The assignee loses access later | The task **keeps** the assignee; the API says `assignee_access: false` and the UI shows "no access". |
| D3 | Personal project key | Derived from the username (letters and digits, upper case, at most 8), with a number added on a clash, as for normal keys. |
| D4 | Claude and the personal project | Allowed: a personal token acts as its owner, and `project: "personal"` names the caller's own personal project. |
| D5 | Deleting a removed user's personal project | Nobody can delete a personal project, not even an application admin (and not the owner either: it would be made again on the next visit anyway). |
| D6 | My work's default grouping | Project, then board. A toggle groups by due date (overdue, this week, later, no date). |
| D7 | One PR | The whole task in one PR. |

Decisions taken inside the scope by the building agent (no one could be asked; recorded for G4):
| # | Question | Decision |
|---|---|---|
| D8 | How the owner holds the project | No membership row: `Project.personal_owner_id` alone makes the owner its project admin (decided in `permissions.py`). So the personal project never appears in member lists, the Users page, People or "removed" checks, and nobody can be added to it. |
| D9 | The reserved word | `personal` is reserved: no normal project gets that slug, and `personal` as a project reference always means the caller's own personal project (REST and MCP). Personal projects get the slug `personal-<username>`. |
| D10 | Archiving | A personal project cannot be archived (it would vanish from the sidebar and be unreachable). Its name, key, colour and settings can change. |
| D11 | Application auditors | They have a personal project like everyone else, and it is theirs to change. |
| D12 | REST field, history, SSE | The REST API takes `assignee_id` (the picker knows ids); MCP takes a username, `"me"` or `""`. History: activity action `assigned` ("Assigned to ana" / "Unassigned"); published as `task.updated`. |
| D13 | Assignee candidates | `GET /api/boards/{id}/assignees` lists the people who may be assigned on that board (anyone who can read the board may ask). It counts as a members view, so it has no MCP tool: Claude assigns by username and the server checks. |
| D14 | My work `due` parameter | `overdue`, `week` (today to 7 days ahead), `later`, `none`; the server's day (UTC). |

## In scope
- `tasks.assignee_id`, `projects.personal_owner_id` (migration 0018, nullable, no backfill).
- Assignee rule, history, `assignee_access`, candidates endpoint, REST and MCP arguments, `search_tasks` filter.
- The personal project: lazy creation, the permission exception in `permissions.py`, everything it switches off.
- My work: `GET /api/me/tasks`, `GET /api/me/personal`, MCP `list_my_tasks`, the `/me` page.
- UI: dialog `Assignee` picker, card initials badge, board filter `assignee`, sidebar "My work" and "Personal".
- ADR-0012, tests per role and channel, docs (CLAUDE.md, `docs/data-model.md`, `docs/mcp-tools.md`, `docs/architecture.md`).

## Out of scope
Several assignees, watchers, notifications or email, sharing a personal project, workload or capacity views,
cross-project drag and drop, per-person rankings, assignee analytics (the ticket mentions an
"unassigned/stale" list only as where a lost assignee could show; no such list exists and none is built),
assigning from the card (the dialog does it), an assignee column in analytics exports, picking users by
display name, a REST `assignee` filter on `GET /api/tasks` (MCP's `search_tasks` has one; the UI filters
client-side).

## Affected software items
| Item | Safety class | How it is affected |
|---|---|---|
| Backend API (`permissions.py`, `projects.py`, `tasks.py`, `my_work.py`, `memberships.py`, `reports.py`, `people.py`, `links.py`) | A | Personal-project access rule; assignee; My work. |
| MCP server | A | `assignee` arguments, `list_my_tasks`, `project: "personal"`. |
| Frontend (`features/me`, `features/board`, `Sidebar.tsx`, `lib/filters.ts`, `lib/sse.ts`) | A | My work page, picker, badge, filter, sidebar entries. |
| Database | A | Migration 0018 (two nullable columns, no backfill). |

## Regulatory impact screen
| Question | Answer | Notes |
|---|---|---|
| Can this change affect patient safety or a clinical output? (ISO 14971) | no | Not a medical device. |
| Does it change how personal or health data is collected, stored, shared or deleted? (GDPR) | yes | Private to-dos are personal data; they are visible to their owner only (ADR-0012). |
| Does it touch authentication, authorization, secrets, network exposure or logging? (ISO 27001) | yes | A new exception in the access rule for application admins and auditors. |
| Does it create, change or delete a GxP record or its audit trail? (ALCOA+) | no | The activity log gains an `assigned` action; it stays append-only. |
| Does it add or update third-party software (SOUP)? (IEC 62304) | no | |
| Does it change user-facing behavior, labeling or instructions for use? | yes | New page, new properties, docs updated. |

## Safety impact
None (class A). Security impact: see risk.md and ADR-0012.
