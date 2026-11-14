---
title: "Scope: TT-030 Claude controls almost everything through MCP"
summary: "Change type: improvement (released as fix:, patch). Ticket: TT-030. Status: G1 approved (relayed), decisions below."
type: "spec"
status: "done"
tags: ["spec", "tt-030"]
aliases: ["TT-030"]
related: []
updated: 2026-11-04
---

# Scope: TT-030 Claude controls almost everything through MCP

_Change type: improvement (released as `fix:`, patch). Ticket: TT-030. Status: G1 approved (relayed), decisions below._

## Goal
Claude can do through MCP everything a person can do through the REST API, except security, users and
access: every REST route outside the excluded areas has an MCP tool (or argument) that calls the same
service with the same rules, and a test keeps it that way.

## Problem report
- **Observed (maintainer, 2026-11-04):** `backend/app/mcp_server.py` covers only part of `backend/app/api/*`.
  For example `create_task` / `update_task` take `start_date` but no `due_date`, so Claude cannot plan a
  task's dates.
- **Expected:** every route outside the excluded areas has an MCP counterpart; a new route without one
  fails a test.

## Gap table (REST has it, MCP does not), checked against the code on `main` (feb8e76)
The row is the board task's table, corrected where the code says otherwise. Corrections are marked **(c)**.

| Area | Missing in MCP | REST route(s) |
|---|---|---|
| Tasks | `due_date` on `create_task` and `update_task` (`""` clears it) | `POST /tasks`, `PATCH /tasks/{id}` |
| Tasks | `parent` on `update_task` (`""` makes it a normal task) | `PATCH /tasks/{id}` |
| Tasks | delete a task | `DELETE /tasks/{id}` |
| Tasks | history | `GET /tasks/{id}/activity` |
| Tasks | sessions of a task | `GET /tasks/{id}/sessions` |
| Tasks **(c)** | subtasks and parent are **not** missing: `get_task` already returns `subtasks`, and `parent_key` is on every task | `GET /tasks/{id}/subtasks`, `GET /tasks/{id}/parent` |
| Comments | delete a comment; list and add comments on canvas notes | `DELETE /comments/{id}`, `GET`/`POST /notes/{id}/comments` |
| Projects | list tags, clear a tag colour, project activity, delete a project (D1) | `GET /projects/{id}/tags`, `DELETE /projects/{id}/tags/{name}`, `GET /projects/{id}/activity`, `DELETE /projects/{id}` |
| Projects **(c)** | `update_project` lacks `key`, `icon`, `archived` and the `people_metrics` setting; `list_projects` cannot list archived projects | `PATCH /projects/{id}`, `GET /projects?archived=` |
| Boards | rename / recolour, reorder, delete with `move_to` / `delete_tasks` (D1) | `PATCH /boards/{id}`, `PUT /projects/{id}/boards/order`, `DELETE /boards/{id}` |
| Boards **(c)** | the boards of every visible project at once | `GET /boards` |
| Columns | reorder; delete with `move_to` (D1) | `PUT /boards/{id}/columns/order`, `DELETE /columns/{id}` |
| Fields | list, update (label, options, show on card, position); delete (D1) | `GET /projects/{id}/fields`, `PATCH /fields/{id}`, `DELETE /fields/{id}` |
| Saved views | list, create, update, delete | `/boards/{id}/views`, `/views/{id}` |
| Milestones | list, update, delete | `GET /projects/{ref}/milestones`, `PATCH`/`DELETE /milestones/{id}` |
| Ideas | get one (with its tasks), delete | `GET`/`DELETE /ideas/{id}` |
| Canvas | the whole canvas (notes **and groups**; `list_notes` gives notes only); group create/update/delete; delete a note; note to task | `GET /projects/{ref}/canvas`, `/note-groups`, `DELETE /notes/{id}`, `POST /notes/{id}/to-task` |
| Analytics | flow, blockers, forecast, people, drill-down task lists, CSV export as text | `/projects/{ref}/analytics/{flow,blockers,forecast,people,tasks,export.csv}` |
| Analytics **(c)** | milestone forecasts (missing from the board task's table) | `GET /projects/{ref}/analytics/forecast/milestones` |
| Reports | schedules list/create/update/delete/run; runs list/get; a run's file | `/projects/{ref}/reports/...` (8 routes) |
| Sessions **(c)** | list and read. Reading follows the REST rule (project members read the project's sessions; a session without a project is its owner's and application admins'); only changes are owner-only | `GET /sessions`, `GET /sessions/{ref}` |

Already covered and kept as they are: everything else (`get_board`, `search_tasks` also serves `GET /tasks`
and `GET /projects/{id}/task-refs`, `get_task` serves links/comments/subtasks/parent, `unlink_tasks` serves
`DELETE /links/{id}`, and so on). The coverage test (REQ-TT-030-57) holds the full route-to-tool map.

## Decisions to take at G1 (proposals, not decisions)

| # | Question | Options | Recommendation |
|---|---|---|---|
| D1 | Destructive structure changes (delete board, column, field, project). CLAUDE.md today keeps them out of MCP. | (a) keep the rule: no delete tools for structure; (b) allow them with the REST safeguards (`move_to` required for a board or column with tasks, `delete_tasks` explicit and never with `move_to`, never a silent drop) plus a required `confirm=true` argument; (c) as (b) but never project deletion. | **(c)**: board, column and field deletes with the REST safeguards and `confirm=true`; project deletion stays UI-only (it drops every board, task and comment with no `move_to` and no undo). CLAUDE.md's rule is reworded to match. Content deletes (task, comment, idea, note, group, view, milestone, tag colour) follow the REST rules with no `confirm`, as in the UI. |
| D2 | Members and roles | Members and roles count as security and stay out (project members, member candidates, the access view, board members). | **As stated**: out of scope, listed in the coverage test's exclusions. |
| D3 | Slicing | One spec, several `fix:` PRs: (1) tasks, comments, ideas, milestones; (2) projects, boards, columns, fields, views, tags; (3) canvas; (4) analytics and reports; (5) sessions and the D1 deletes. | **As proposed**, with the coverage test added in PR 1 with every not-yet-covered route in a `PENDING` list that each later PR empties; PR 5 removes `PENDING`. Docs are updated in each PR for its tools. |
| D4 | CSV export through MCP | (a) `export_analytics_csv` calls `export.analytics_csv`: same access, same rows, and records the `analytics.exported` security event like a download; (b) call `export.build_csv`, which records nothing; (c) no CSV tool: `get_kpi_tasks` already returns the same rows. | **(a)**: an export is an export whoever makes it; the audit trail must not depend on the channel. |
| D5 | Report webhooks through MCP | (a) `create_report_schedule` / `update_report_schedule` take `webhook_url` like REST; (b) MCP tools cannot set or change a webhook URL (a person does it in the UI); they may clear it. | **(b)**: a webhook sends project data to any public https host on a timer; a prompt-injected Claude could point it at an attacker. Reads show the masked form only, in every case. |
| D6 | Tool naming and identifiers | (a) `verb_noun` snake_case like today (`delete_task`, `list_views`, `get_flow`), reports prefixed `report_` (`list_report_schedules`); projects/boards by slug or id, columns by name or id, tasks by key or id, fields by key or id, other entities by numeric id; (b) one tool per entity with an `action` argument. | **(a)**: matches the existing 34 tools; one obvious way. |
| D7 | Routes left out besides D2 | Auth (`/auth/*`), users (`/users/*`), tokens (`/tokens/*`), `GET /security-events`, the SSE stream (`GET /events`), the Stop hook's `POST /sessions/{ref}/activity` (hook plumbing, no user meaning) and `DELETE /projects/{id}` if D1 = (c). | **As listed**, each with its reason in the coverage test. |
| D8 | `list_notes` vs the new `get_canvas` | (a) keep `list_notes` and add `get_canvas` (notes and groups); (b) replace `list_notes` with `get_canvas`. | **(a)**: removing a tool breaks prompts that use it; `list_notes` stays as the light read. |

## Decisions (maintainer, 2026-11-04, relayed by the starting session)
| # | Decision |
|---|---|
| D1 | (c): board, column and field deletes through MCP with `confirm=true` and the REST safeguards (`move_to`, never a silent drop); project deletion stays UI-only; the CLAUDE.md rule on destructive changes is updated to match. |
| D2 | Agreed: members and roles stay out. |
| D3 | **Changed from the proposal:** everything ships in **one** PR. No `PENDING` list: the route coverage test lands complete, with only the excluded routes listed. |
| D4, D6, D7, D8 | As recommended. |
| D5 | As recommended: MCP cannot set a webhook URL and can only clear one. |

## In scope
- New MCP tools and arguments for every gap row above, per the D1-D8 recommendations.
- A coverage test mapping every REST route to an MCP tool or an excluded area.
- `docs/mcp-tools.md` and CLAUDE.md describe every tool; the "Deliberately not in MCP" section and the
  CLAUDE.md destructive-change rule are rewritten to match D1.

## Out of scope
- Security and users: auth, passwords, MFA, tokens, the Users page, security events.
- Project and board members and access (D2).
- The SSE stream; MCP notifications or subscriptions.
- New REST routes or service behaviour: tools only wrap what exists (a service change is allowed only
  where a tool cannot otherwise call it, and then it is listed in design.md).
- Bulk tools (move or update many tasks at once), undo, a "dry run" mode.
- The UI: no screen changes.

## Affected software items
| Item | Safety class | How it is affected |
|---|---|---|
| MCP server (`backend/app/mcp_server.py`) | A | About 55 new tools, new arguments on 4 tools. |
| Backend API (`backend/app/services`) | A | Called, not changed (see design.md for the one exception, if any). |
| Frontend, Database | A | None (no migration). |

## Regulatory impact screen
| Question | Answer | Notes |
|---|---|---|
| Can this change affect patient safety or a clinical output? (ISO 14971) | no | Not a medical device. |
| Does it change how personal or health data is collected, stored, shared or deleted? (GDPR) | yes | Claude can read the People tab, sessions and histories, and delete content, under the same rules as the UI. See risk.md. |
| Does it touch authentication, authorization, secrets, network exposure or logging? (ISO 27001) | yes | New entry points to existing services; webhook URLs and the export audit event. See risk.md. |
| Does it create, change or delete a GxP record or its audit trail? (ALCOA+) | no | `activity_log` stays append-only; deletes are recorded as today. |
| Does it add or update third-party software (SOUP)? (IEC 62304) | no | |
| Does it change user-facing behavior, labeling or instructions for use? | yes | `docs/mcp-tools.md`, CLAUDE.md. |

## Safety impact
None (Class A, no clinical function).
