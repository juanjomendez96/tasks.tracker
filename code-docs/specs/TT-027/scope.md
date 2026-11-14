---
title: "Scope: TT-027 Record Claude sessions in worktrees and background agents"
summary: "Change type: feature (released as fix:, patch). Ticket: TT-027. Status: G1 approved by the maintainer on 2026-11-03."
type: "spec"
status: "done"
tags: ["spec", "tt-027"]
aliases: ["TT-027"]
related: []
updated: 2026-11-03
---

# Scope: TT-027 Record Claude sessions in worktrees and background agents

_Change type: feature (released as `fix:`, patch). Ticket: TT-027. Status: G1 approved by the maintainer on 2026-11-03._

## Goal
Every Claude session that works on this repository is recorded, including sessions started in a git worktree
and the background agents (subagents) a session starts, often in a worktree of their own.

## Problem report (2026-11-03, maintainer)
- **Observed:** only two sessions are listed although a lot of the work ran in worktrees.
- **Causes:** (1) the hooks live in each branch's `.claude/settings.json`, so a session started in a worktree of a
  branch older than TT-025 records nothing; (2) background agents are not Claude Code sessions: they fire
  `SubagentStart` / `SubagentStop`, which TT-025 does not handle; (3) a session started before
  `TRACKER_API_TOKEN` was set is skipped (by design, logged).

## Decisions (maintainer, 2026-11-03)
| # | Question | Decision |
|---|---|---|
| D1 | Background agents | **Their own session**, linked to the parent session (agent type, worktree path, branch, commit, transcript path only) and shown nested under it. Tasks they change link to it. |
| D2 | Hooks independent of the branch | **Also at user level** (`~/.claude/settings.json`), installed by `make install-user-hooks`; the hook skips repositories without `.tasks-tracker.json` and stays silent where the project's own hook runs, so nothing is recorded twice. |
| D3 | Display | The Sessions page shows each session's worktree path and branch, with agents nested under their session. |

## In scope
- Hook: `SubagentStart` / `SubagentStop`; `.tasks-tracker.json` found in the main repository from a worktree;
  a `--user` mode for the user-level copy (skip without a marker, skip where the project hook is configured).
- Project `.claude/settings.json`: the two subagent events. `make install-user-hooks` (idempotent merge into
  `~/.claude/settings.json`, backup first, other settings untouched); `make doctor` reports it.
- Sessions: `parent_id` and `agent_type` (migration `0016`); start with a parent session id; end may record where
  the work ended (cwd, branch, commit, transcript path).
- Sessions page: agents nested under their parent; worktree path and branch per session.
- Tests, README, CLAUDE.md, docs (data model, ADR-0009 note).

## Out of scope
- Storing anything from transcripts or the agents' final messages (TT-025 D4: paths only).
- Backfilling past sessions or agents (TT-025 D5).
- Sessions of other repositories: the user-level hook ignores them.

## Affected software items
| Item | Safety class | How it is affected |
|---|---|---|
| Backend API (`services/sessions.py`, schemas, models) | A | Parent link and agent type; end with location. |
| Database | A | Migration `0016`: two nullable columns and a foreign key on `claude_sessions`. |
| Hook and scripts (`scripts/`) | A | Subagent events, marker fallback, user mode, installer, doctor. |
| Frontend (`features/sessions`) | A | Nested agents, worktree and branch. |
