---
title: "Scope: TT-025 Capture Claude Code sessions reliably, with the real session id"
summary: "Change type: bug fix and feature (released as fix:, patch). Ticket: TT-025. Milestone v1.0.0. Status: draft for gate G1."
type: "spec"
status: "done"
tags: ["spec", "tt-025"]
aliases: ["TT-025"]
related: []
updated: 2026-11-03
---

# Scope: TT-025 Capture Claude Code sessions reliably, with the real session id

_Change type: bug fix and feature (released as `fix:`, patch). Ticket: TT-025. Milestone v1.0.0. Status: draft for gate G1._

## Goal
Every Claude Code session in this repository is recorded in the tracker with its real Claude Code session id,
can be found again (transcript path, `claude --resume <id>`), shows what was done, and links to the tasks it
touched, without relying on the model to remember.

## Problem report
- **Observed (2026-11-03):** only one session was ever recorded (2026-11-02). Since TT-007 (v0.0.7) every MCP
  call is rejected because `.mcp.json` sends `Bearer ${TRACKER_API_TOKEN}` and the variable is not set where
  Claude Code starts. The id stored is the claude.ai web session id (`session_01…`), not the Claude Code
  session UUID. Recording depends on the model calling `start_session` / `end_session`; `ended_at` stays empty
  when it does not. Tasks are linked only by explicit `link_task_to_session` calls.
- **Expected:** a session record per Claude Code session, with the real id, start/end, branch, tasks touched.
- **How to reproduce:** start Claude Code in the repo without `TRACKER_API_TOKEN`; no session appears.
- **Since when:** v0.0.7 for the token; always for the id and the reliance on the model.

## Decisions (maintainer, 2026-11-03)
| # | Question | Decision |
|---|---|---|
| D1 | Capture | Claude Code hooks (deterministic) **and** the MCP tools (notes, summary, explicit links). |
| D2 | Primary id | The Claude Code session UUID (`external_session_id`); the claude.ai web session id is an optional extra field. |
| D3 | Automatic links | To the most recent open session of the same person on the `claude` channel. |
| D4 | Transcript | Store the path only, never the content. |
| D5 | Past sessions | No backfill. |
| D6 | Hook credentials | The same personal token from `TRACKER_API_TOKEN`. |
| D7 | "Not closed" | After 12 hours without activity. |

Decisions proposed by this spec (to confirm at G1):
- **S1** A session gets an owner (`user_id`, the person whose token started it), needed for D3 and for access.
- **S2** "Activity" for D7 and for "last active" = the hook's Stop event or any tracker change made by the
  owner on the `claude` channel while the session is open.
- **S3** The project of a session comes from `.tasks-tracker.json` at the repo root (`{"project": "<slug>"}`),
  read by the hook; without it the session has no project.

## In scope
- `scripts/claude_session_hook.py` (stdlib only) and hook entries in `.claude/settings.json` for SessionStart,
  SessionEnd and Stop.
- New session fields and an owner; idempotent start/resume, end with reason, last active, status
  (open / ended / not closed).
- Automatic task links (created / worked_on / completed) for changes made on the `claude` channel.
- `additionalContext` at SessionStart telling the model its tracker session id.
- `make doctor` (token present and accepted, API reachable), README "Connect Claude" section.
- `.tasks-tracker.json` in this repo with `{"project": "tasks-tracker"}`.
- Sessions page: real id with copy, `claude --resume <id>` command with copy, status, duration, branch and
  commit, model, tasks touched by relation, notes, summary; filters by project, branch, status, date.
- The task dialog lists the sessions that touched the task.

## Out of scope
- Storing transcripts or prompts (D4), backfill (D5), token or cost tracking, session analytics, tools other
  than Claude Code, changing the MCP auth model.

## Affected software items
| Item | Safety class | How it is affected |
|---|---|---|
| Backend API (`app/api`, `app/services`) | A | Sessions service: owner, new fields, status, automatic links from task services. |
| MCP server | A | `start_session` accepts the new fields; tools link automatically. |
| Frontend | A | Sessions page and task dialog. |
| Database | A | Migration: new columns on `claude_sessions`. |
| Claude Code hook script (new) | A | New local script run by Claude Code (ADR-0009). |

## Regulatory impact screen
| Question | Answer | Notes |
|---|---|---|
| Can this change affect patient safety or a clinical output? (ISO 14971) | no | |
| Does it change how personal or health data is collected, stored, shared or deleted? (GDPR) | yes (low) | Stores local file paths and the owner of each session. See risk.md privacy screen. |
| Does it touch authentication, authorization, secrets, network exposure or logging? (ISO 27001) | yes | Hook uses the personal token; local log file; session access by owner/project. |
| Does it create, change or delete a GxP record or its audit trail? (ALCOA+) | no | Session events are activity rows as today. |
| Does it add or update third-party software (SOUP)? (IEC 62304) | no | Python stdlib only. |
| Does it change user-facing behavior, labeling or instructions for use? | yes | Sessions page, task dialog, README "Connect Claude". |

## Safety impact
None clinical. Risks: token leakage through the hook or its log, the hook slowing or breaking Claude, tasks
linked to the wrong session, and paths revealing local details. Each has a control in risk.md.
