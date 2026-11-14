---
title: "Design: TT-027"
summary: "Status: G2+G3 approved by the maintainer on 2026-11-03."
type: "spec"
status: "done"
tags: ["spec", "tt-027"]
aliases: ["TT-027"]
related: []
updated: 2026-11-03
---

# Design: TT-027

_Status: G2+G3 approved by the maintainer on 2026-11-03._

## Data
- `claude_sessions.parent_id` (FK to `claude_sessions.id`, `ON DELETE SET NULL`, indexed) and `agent_type`
  (string, nullable). Migration `0016_session_agents` (columns only, downgrade drops them).
- An agent session is a normal session row: its `external_session_id` is the subagent's `agent_id`.

## API and services
- `SessionStart` gains `parent_session_id` (external id of the parent) and `agent_type`. `start_session` resolves the
  parent with `get_session_row` (404 if not visible) and `_require_owner` (403), sets `parent_id`, and takes the
  parent's `project_id` when none is given.
- `SessionEnd` gains optional `cwd`, `git_branch`, `git_commit`, `transcript_path`; `end_session` stores the ones
  given (where an agent finished).
- `SessionOut` gains `parent_id` and `agent_type`. The list is unchanged (newest first); the page nests.

## Hook (`scripts/claude_session_hook.py`, stdlib, Python 3.9)
- `SubagentStart`: `POST /api/sessions` with `external_session_id=agent_id`, `parent_session_id=session_id`,
  `agent_type`, `cwd`, branch, commit, `start_source="subagent"`; no `additionalContext` output.
- `SubagentStop`: `POST /api/sessions/{agent_id}/end` with reason `subagent_stop`, `cwd`, branch, commit,
  `transcript_path=agent_transcript_path`. `last_assistant_message` is never read.
- Marker: `.tasks-tracker.json` in `CLAUDE_PROJECT_DIR`/cwd, else in the main repository
  (`git rev-parse --path-format=absolute --git-common-dir`, its parent directory).
- `--user`: exit silently when no marker is found, or when `$CLAUDE_PROJECT_DIR/.claude/settings.json` mentions
  `claude_session_hook.py` (the project hook runs there).

## Scripts
- `scripts/install_user_hooks.py` + `make install-user-hooks`: loads `~/.claude/settings.json` (or `{}`), copies it to
  `settings.json.bak-<timestamp>` when present, adds for the five events one matcher-less entry running
  `python3 "<abs repo>/scripts/claude_session_hook.py" --user` (timeout 5) unless an entry with that command exists,
  writes it back with the same JSON formatting (indent 2).
- `doctor.py`: project hooks for five events; a line for the user-level hook (installed or not; not a failure).

## Frontend
- `Sessions.tsx`: top-level rows are sessions without a listed parent; each row lists its agents underneath
  (type, status, branch, worktree path, duration). Every row shows its worktree path (`cwd`) and branch.

## Tests (first)
- Backend `tests/test_session_agents.py`: REQ-01/02 (parent, project inheritance, refusals, end with location).
- Stdlib `tests/test_claude_session_hook.py`: REQ-01/02/03/04 (subagent events, marker fallback in a real git
  worktree, `--user` silence rules); `tests/test_install_user_hooks.py`: REQ-05; `tests/test_doctor.py`: REQ-05/06.
- e2e `sessions.spec.ts`: REQ-07 with evidence. Docs test for REQ-08.
