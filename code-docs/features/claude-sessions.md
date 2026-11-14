---
title: "Claude sessions"
summary: "A log of Claude Code sessions and their background agents, recorded by hooks, linked to the tasks Claude touched, with status computed from activity."
type: "feature"
tags: ["feature", "claude", "sessions"]
aliases: ["TT-025", "TT-027", "TT-061"]
related: ["[[features/connect-claude-code]]", "[[features/home]]", "[[svc-sessions]]", "[[svc-session_links]]", "[[ui-sessions]]", "[[0009-capture-claude-code-sessions-with-hooks]]"]
source: ["scripts/claude_session_hook.py", "backend/app/services/sessions.py", "backend/app/services/session_links.py", "backend/app/api/sessions.py", "frontend/src/features/sessions/Sessions.tsx"]
updated: 2026-11-14
---

# Claude sessions

## What it does

![The Sessions page](../assets/claude-sessions.png)

Every Claude Code session in this repository is recorded by the session hook (see Connect Claude
Code). Claude adds notes with `log_session_note` and a summary with `end_session`. Tasks Claude creates,
changes, moves, comments on or adds a pull request to are linked to its session automatically (created,
worked on, completed when moved to a done column); `link_task_to_session` links one by hand.

The **Claude sessions** page lists them with filters for project, branch, status and dates (kept in the
URL). A session shows its id and the `claude --resume <id>` command, each with a copy button, its status
(**open**, **ended**, or **not closed** when it has had no activity for 12 hours), start, end or last
activity, duration, branch and commit, worktree folder, model, the tasks it touched, notes and summary.
Background agents are listed under the session that started them, with their type, status, branch and
worktree; an agent shows who started it instead of a resume command. They are folded under their session
(a session with a running agent starts unfolded): the chevron line says how many there are, how many are
open and when the newest started, and **Collapse all** / **Expand all** sit in the page header. What you
fold is remembered in this browser. A task's dialog
lists the sessions that touched it. A session belongs to the person whose token recorded it: only they
can change it, and a session without a project is visible to them and to application admins only.

## How it works

- **Recording.** `scripts/claude_session_hook.py` runs from Claude Code hooks in `.claude/settings.json` (SessionStart, Stop, SessionEnd, SubagentStart, SubagentStop) through the REST API with `TRACKER_API_TOKEN` ([ADR-0009](../adr/0009-capture-claude-code-sessions-with-hooks.md)). The id is Claude Code's `session_id`; the project comes from `.tasks-tracker.json`. The hook is stdlib-only and must run on Python 3.9, never blocks (2 s, exit 0), never prints the token and never opens the transcript.
- **Service.** [`sessions`](../modules/svc-sessions.md): a session has an owner (`user_id`) and only the owner changes it; without a project it is visible to the owner and application admins. Status is computed (`sessions.status_of`, 12 h).
- **Agents.** An agent is its own session (`external_session_id` = `agent_id`, `agent_type`, `parent_id`; the parent must be the same owner's), ended with where it finished (cwd, branch, commit, transcript path; never the last message). In a worktree the hook reads `.tasks-tracker.json` from the main repository.
- **Links to tasks.** Task, move, comment and PR changes on the `claude` channel are linked to the owner's latest open session by [`session_links`](../modules/svc-session_links.md), inside the change's transaction.
- **User-level hook.** `make install-user-hooks` (`scripts/install_user_hooks.py`) adds a `--user` copy that does nothing without a marker or where the project's hook already runs. `make doctor` checks the connection.
- **UI.** The Sessions page nests agents under their parent, folded by default unless one is open; only explicit choices are kept, per person in guarded `localStorage` (`tt.sessions.agents.<username>`).

## Source and tests

Source:

- [`scripts/claude_session_hook.py`](../../scripts/claude_session_hook.py)
- [`backend/app/services/sessions.py`](../../backend/app/services/sessions.py)
- [`backend/app/services/session_links.py`](../../backend/app/services/session_links.py)
- [`backend/app/api/sessions.py`](../../backend/app/api/sessions.py)
- [`frontend/src/features/sessions/Sessions.tsx`](../../frontend/src/features/sessions/Sessions.tsx)

Module pages: [sessions](../modules/svc-sessions.md), [session_links](../modules/svc-session_links.md), [ui sessions](../modules/ui-sessions.md).

Interfaces:

- [REST API reference](../api/rest.md)
- MCP tools: the *Claude sessions* section of [mcp-tools](../mcp-tools.md)

Tests:

- [`backend/tests/test_session_capture.py`](../../backend/tests/test_session_capture.py)
- [`backend/tests/test_session_agents.py`](../../backend/tests/test_session_agents.py)
- [`backend/tests/test_mcp_sessions_deletes.py`](../../backend/tests/test_mcp_sessions_deletes.py)
- [`e2e/tests/sessions.spec.ts`](../../e2e/tests/sessions.spec.ts)
- [`e2e/tests/sessions-agents.spec.ts`](../../e2e/tests/sessions-agents.spec.ts)
- [`tests/test_claude_session_hook.py`](../../tests/test_claude_session_hook.py)
- [`tests/test_doctor.py`](../../tests/test_doctor.py)

Decisions: [ADR-0009](../adr/0009-capture-claude-code-sessions-with-hooks.md).

See also: [connect-claude-code](connect-claude-code.md), [home](home.md).
