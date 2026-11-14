---
title: "Design: TT-025"
summary: "Backend: migration 00NNsessionownerandfields (number picked at build time; TT-023 also adds one) adds to claudesessions: userid (FK users, nullable for the old row), websessionid, transcriptpath, gitcommit, claudecodeversion,."
type: "spec"
status: "done"
tags: ["spec", "tt-025"]
aliases: ["TT-025"]
related: []
updated: 2026-11-03
---

# Design: TT-025

## Approach
A stdlib-only script `scripts/claude_session_hook.py` reads the hook event JSON from stdin and calls the REST
API with `Authorization: Bearer $TRACKER_API_TOKEN` (base URL `TRACKER_API_URL`, default
`http://localhost:8000`), with a 2 s total timeout, and always exits 0. `.claude/settings.json` keeps its
`enabledPlugins` and adds `hooks.SessionStart`, `hooks.SessionEnd` and `hooks.Stop`, each running
`python3 "$CLAUDE_PROJECT_DIR"/scripts/claude_session_hook.py`. On SessionStart it posts the session (git
branch and commit via `git rev-parse` with a short timeout) and prints
`{"hookSpecificOutput": {"hookEventName": "SessionStart", "additionalContext": "Tracker session id: <id> ..."}}`;
on SessionEnd it posts `/end` with the reason; on Stop it posts `/activity`. The exact hook field names
(`session_id`, `transcript_path`, `cwd`, `hook_event_name`, `source`, `reason`) and the output shape are
checked against the current Claude Code hooks documentation in task 1 before any code is written.

Backend: migration `00NN_session_owner_and_fields` (number picked at build time; TT-023 also adds one)
adds to `claude_sessions`: `user_id` (FK users, nullable for the old row), `web_session_id`,
`transcript_path`, `git_commit`, `claude_code_version`, `start_source`, `end_reason`, `last_active_at`.
Hand-written, with a downgrade, after a `pg_dump`. `services/sessions.py` gains `touch`, `status_of` and
`link_from_change(db, principal, task, relation)`; the task, comment and pull-request services call it after
their change when `principal.channel == "claude"`. `SessionOut` gains the new fields and `status`.
New route `POST /api/sessions/{ref}/activity`; `GET /api/sessions` gains `branch`, `status`, `from`, `to`;
`GET /api/tasks/{id}/sessions` for the dialog.

## Decisions
| Decision | Rationale | Rejected alternatives (one line each) | ADR |
|---|---|---|---|
| Hooks call the REST API, not MCP | Plain HTTP from a stdlib script; no MCP client needed. | An MCP client in the hook: heavy, slow to start. | ADR-0009 |
| Status computed, not stored | One rule (D7), always current. | A stored status updated by a job: needs a scheduler. | |
| Auto-links in the services after the change | Services decide; routers and MCP stay thin. | An `events.record` listener: hides a write inside logging. | |
| Session owner column | D3 needs "same person"; access needs an owner for sessions without a project. | Infer from activity rows: ambiguous. | |
| Project from `.tasks-tracker.json` | Explicit, versioned with the repo. | Guess from the folder name: fragile. | |

## Software items and interfaces
| Item | Change | Interface / contract | Requirements |
|---|---|---|---|
| `scripts/claude_session_hook.py` | new | stdin hook JSON → REST calls → stdout JSON | REQ-TT-025-01, 03, 04, 08, 09, 10, 11, 12 |
| `.claude/settings.json`, `.tasks-tracker.json` | hooks, project mapping | | REQ-TT-025-01, 11 |
| `services/sessions.py`, `api/sessions.py`, `schemas.py` | owner, fields, status, activity, filters | | REQ-TT-025-02 to 07 |
| `services/tasks.py`, `comments.py` | call `link_from_change` | | REQ-TT-025-07 |
| `mcp_server.py` | `start_session` new optional fields | | REQ-TT-025-02 |
| Migration `00NN` | new columns | | REQ-TT-025-02 to 06 |
| `scripts/doctor.py` + `make doctor` | new | | REQ-TT-025-13 |
| `features/sessions/Sessions.tsx`, task dialog | UI | | REQ-TT-025-14, 15 |

## SOUP changes
N/A (Python standard library only).
