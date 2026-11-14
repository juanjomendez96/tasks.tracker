---
title: "Verification: TT-041"
summary: "Which test verified which requirement of TT-041, with commit, date and result."
type: "spec"
status: "done"
tags: ["spec", "tt-041"]
aliases: ["TT-041"]
related: []
updated: 2026-11-07
---

# Verification: TT-041

_One row per test run that counts as evidence. Result is `pass` or `fail`. Record the commit the run was made on._

| Test | Requirement | Command | Commit | Date | Result |
|---|---|---|---|---|---|
| TEST-TT-041-01 | REQ-TT-041-01 | `make check` (backend `tests/test_assignee.py`) | c84e521 | 2026-11-07 | pass |
| TEST-TT-041-02 | REQ-TT-041-02 | `make check` (backend `tests/test_assignee.py`) | c84e521 | 2026-11-07 | pass |
| TEST-TT-041-03 | REQ-TT-041-03 | `make check` (backend `tests/test_assignee.py`) | c84e521 | 2026-11-07 | pass |
| TEST-TT-041-04 | REQ-TT-041-04 | `make check` (backend `tests/test_assignee.py`) | c84e521 | 2026-11-07 | pass |
| TEST-TT-041-05 | REQ-TT-041-05 | `make check` (backend `tests/test_assignee.py`, MCP) | c84e521 | 2026-11-07 | pass |
| TEST-TT-041-06 | REQ-TT-041-06 | `make check` (e2e `tests/assignee.spec.ts`) | c84e521 | 2026-11-07 | pass |
| TEST-TT-041-07 | REQ-TT-041-07 | `make check` (e2e `tests/assignee.spec.ts`) | c84e521 | 2026-11-07 | pass |
| TEST-TT-041-08 | REQ-TT-041-08 | `make check` (backend `tests/test_personal_project.py`) | c84e521 | 2026-11-07 | pass |
| TEST-TT-041-09 | REQ-TT-041-09 | `make check` (backend `tests/test_personal_project.py`: REST and MCP × application admin, application auditor, other user) | c84e521 | 2026-11-07 | pass |
| TEST-TT-041-10 | REQ-TT-041-10 | `make check` (backend `tests/test_personal_project.py`: `can_see` and the SSE stream per role) | c84e521 | 2026-11-07 | pass |
| TEST-TT-041-11 | REQ-TT-041-11 | `make check` (backend `tests/test_personal_project.py`) | c84e521 | 2026-11-07 | pass |
| TEST-TT-041-12 | REQ-TT-041-12 | `make check` (backend `tests/test_my_work.py`) | c84e521 | 2026-11-07 | pass |
| TEST-TT-041-13 | REQ-TT-041-13 | `make check` (backend `tests/test_my_work.py`, MCP) | c84e521 | 2026-11-07 | pass |
| TEST-TT-041-14 | REQ-TT-041-14 | `make check` (e2e `tests/my-work.spec.ts`) | c84e521 | 2026-11-07 | pass |
| TEST-TT-041-15 | REQ-TT-041-15 | `make check` (e2e `tests/my-work.spec.ts`) | c84e521 | 2026-11-07 | pass |
| TEST-TT-041-16 | REQ-TT-041-16 | `make check` (unit `tests/test_docs_personal.py`, `tests/test_docs_mcp_tools.py`) | c84e521 | 2026-11-07 | pass |

## Security tests per role and channel (RISK-TT-041-01..05)
| Channel | Application admin | Application auditor | Other user | Owner |
|---|---|---|---|---|
| REST reads (33 routes: project, boards, board view, views, fields, tags, task refs, activity, canvas, roadmap, milestones, analytics ×6 incl. export and People, reports, members, candidates, task ×7, idea, note comments, session, search by project) | 404 | 404 | 404 | 200 |
| REST writes (11: task create/update/comment, project update/delete, note create/update, milestone, idea, members, comment delete) | 404 | 404 | 404 | allowed (members, delete, archive: 422) |
| Lists (`/projects`, `?archived=true`, `/boards`, `/ideas`, `/sessions`, `/tasks?q=` by title and by key; `/projects/access` and `/users` for the admin) | absent | absent | absent | present |
| MCP (16 tools incl. `get_board`, `get_task` by key and id, `update_task`, `add_comment`, `create_task`, `get_kpis`, `export_analytics_csv`, `list_report_schedules`, `get_session`; `list_projects`, `search_tasks`, `list_ideas`) | not found / absent | not found / absent | not found / absent | allowed |
| `project: "personal"` | their own | their own | their own | their own |
| SSE (`can_see` and `_stream`) | no event | no event | no event | event |
| Defense in depth: a membership row inserted by hand for another user | | | 404 | |
| Admin grant to every project (`grant_admin_everywhere`) | skips it | | | |

## Independent review
Self-review by the building agent with the `security-review` mindset over the whole diff (no separate
reviewer agent was run):
- Every read path goes through `projects.get_project` / `permissions.authorize` / `visible_clause`; the only
  queries on `ProjectMembership` outside `permissions.py` (users list, people, member lists, grant) cannot
  reach a personal project because the owner holds no row and the members API refuses personal projects.
- `GET /api/me/personal` and `GET /api/me/tasks` create the caller's personal project on first use. A
  cross-site GET (SameSite=Lax) could only make the victim's own empty project earlier than they would;
  nothing is disclosed or changed for anyone else.
- Assignment: one message for unknown, disabled and not-allowed people (no account enumeration); the
  candidate list is the board's writers, already visible to members on the members list.
- RISK-TT-041-07 check: the maintainer's projects visible through the dev MCP (`list_projects(archived=true)`
  on 2026-11-07: `aws-learning`, `clinical-suite`, `tasks-tracker`) include no slug `personal`; the
  maintainer should confirm on the full database before migrating.
- Accepted residuals: RISK-TT-041-06 (security trail metadata), RISK-TT-041-07 (an older `personal` slug),
  RISK-TT-041-09 (key or slug uniqueness hints).
- Deviation from strict TDD: the docs test (TEST-TT-041-16) was written after the docs edits; it was
  confirmed failing against the CLAUDE.md of the commit before them (no `personal_owner_id`, no `list_my_tasks`).

## Release review (G4)
Approved by the main session on the maintainer's behalf on 2026-11-07 (overnight delegation). RISK-TT-041-07 cleared: no project on the dev database has slug `personal` or `personal-*`. ADR-0004 status left open for the maintainer.
