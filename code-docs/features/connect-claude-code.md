---
title: "Connect Claude Code"
summary: "How Claude Code reaches the board: a personal token, the MCP endpoint, the session hooks, background agents in worktrees, and the groups of MCP tools."
type: "feature"
tags: ["feature", "claude", "mcp"]
aliases: ["TT-030", "MCP", "mcp setup"]
related: ["[[features/claude-sessions]]", "[[features/users-and-roles]]", "[[svc-tokens]]", "[[svc-sessions]]", "[[ui-auth]]", "[[0003-authenticate-with-sessions-and-personal-tokens]]", "[[0009-capture-claude-code-sessions-with-hooks]]"]
source: ["backend/app/mcp_server.py", ".mcp.json", "scripts/doctor.py", "scripts/claude_session_hook.py", "scripts/install_user_hooks.py"]
updated: 2026-11-14
---

# Connect Claude Code

## What it does

Claude Code signs in with a personal API token, not with a password. Create one once:

1. Sign in, open **Password and sign-in** from the menu on your name (`/settings/security`) and create a token under **Personal API tokens**.
   The token is shown once. Copy it.
2. In the shell that starts Claude Code (for example in your shell profile), export it:

   ```sh
   export TRACKER_API_TOKEN=tt_...
   ```

The repository includes a [`.mcp.json`](../../.mcp.json) that points Claude Code at the MCP endpoint
(`${TRACKER_API_URL:-http://localhost:8000}/mcp`, so set `TRACKER_API_URL` when the API is on another
port) and sends `Authorization: Bearer ${TRACKER_API_TOKEN}`. Claude then acts as you, with your roles on each project.
Its changes appear in the history as made by Claude for you. The same file also lists a `chartdb` server
(a local ChartDB MCP, `${CHARTDB_MCP_URL:-http://127.0.0.1:8420/mcp}`), unrelated to the tracker. To add
the tracker's server by hand instead:

```sh
claude mcp add --transport http tasks-tracker http://localhost:8000/mcp \
  --header "Authorization: Bearer $TRACKER_API_TOKEN"
```

Revoke a token on the same page when you stop using it. A revoked token stops working at once.

3. Restart Claude Code from that shell, then check the connection:

   ```sh
   make doctor
   ```

   It says whether the token is set and accepted, whether the API answers, and whether the session hooks
   are configured, and how to fix each one. It never prints the token.

**Sessions are recorded automatically.** The repository's `.claude/settings.json` runs
`scripts/claude_session_hook.py` when a Claude Code session starts, stops and ends. With the same token it
records the session under Claude Code's own session id (the one `claude --resume` takes), with the folder,
git branch and commit, model and transcript path (never the transcript's content). The project comes from
[`.tasks-tracker.json`](../../.tasks-tracker.json). Claude is told the id, so its notes and summary land on the
right session. The hook never slows Claude down or stops it: it gives up after 2 seconds and writes why to
`~/.claude/tasks-tracker-hook.log` (without the token).

**Background agents and worktrees.** A background agent that a session starts (often in a git worktree of
its own) is recorded as its own session under the one that started it, with its agent type and the
worktree, branch and commit where it finished; its final message is never sent. In a worktree the project
is read from the main repository's `.tasks-tracker.json` when the branch has none. A worktree of a branch
older than these hooks has no `.claude/settings.json` hooks at all, so also run, once:

```sh
make install-user-hooks
```

It adds the same hook to `~/.claude/settings.json` (a backup is written first, everything else is kept,
and running it again changes nothing). That copy does nothing outside a repository with
`.tasks-tracker.json`, and nothing where the project's own hook runs, so no session is recorded twice.
`make doctor` says whether it is installed.

Then ask Claude things like "show me the board for inbox", "create a task for the bug we just found",
or run the `plan_next_steps` prompt.

The full list of tools, with their arguments, is in [code-docs/mcp-tools.md](../mcp-tools.md). In short:

- Projects and boards: `list_projects`, `get_board`, `create_project`, `update_project`,
  `get_project_activity`, `list_boards`, `create_board`, `update_board`, `reorder_boards`,
  `delete_board`, `add_column`, `update_column`, `reorder_columns`, `delete_column`
- Saved views: `list_views`, `create_view`, `update_view`, `delete_view`
- Customisation: `define_field`, `list_fields`, `update_field`, `delete_field` (custom task fields),
  `list_tags`, `set_tag_color`, `clear_tag_color`
- Tasks: `search_tasks`, `get_task`, `create_task`, `update_task`, `delete_task`, `move_task` (also
  across boards), `get_task_history`, `list_task_sessions`, `add_pull_request`, `link_tasks`,
  `unlink_tasks`, `add_comment`, `delete_comment` (`create_task` and `update_task` take `parent` for
  subtasks, and `start_date` and `due_date`; an `@username` in a comment notifies that person)
- Home and my work: `get_home` (what is on my plate), `list_my_tasks`, `list_notifications` (read
  only: who mentioned me, where and when)
- Ideas: `add_idea`, `update_idea`, `get_idea`, `delete_idea`, `list_ideas`, `promote_idea` (onto a
  board, one task or several)
- Sessions: `start_session`, `log_session_note`, `link_task_to_session`, `end_session`,
  `list_sessions`, `get_session`
- Analytics (project admins only, except People): `get_kpis`, `get_flow`, `get_blockers`,
  `get_forecast`, `get_milestone_forecasts`, `get_people`, `get_kpi_tasks`, `export_analytics_csv`
- Scheduled reports (project admins only): `list_report_schedules`, `create_report_schedule`,
  `update_report_schedule`, `delete_report_schedule`, `run_report_schedule`, `list_report_runs`,
  `get_report_run`, `get_report_file`. A webhook URL can only be set in the UI.
- Roadmap and milestones (project admins only): `get_roadmap`, `create_milestone`,
  `list_milestones`, `update_milestone`, `delete_milestone`. Setting a task's milestone needs
  project admin.
- Canvas: `list_notes`, `get_canvas`, `add_note`, `update_note`, `delete_note`, `note_to_idea`,
  `note_to_task`, `create_note_group`, `update_note_group`, `delete_note_group`,
  `list_note_comments`, `add_note_comment` (see [Canvas](canvas.md))

`board` arguments default to the project's first board. Deleting a board, column or field through MCP
needs `confirm=true` and never drops tasks silently. Deleting a project, and everything about users,
security, members and access, is only possible in the UI.

## How it works

- **Mount.** The MCP server (`MCPServer` from the `mcp` 2.x SDK) is mounted at `/mcp` next to the REST API in the same process; both are thin wrappers over the same services. Tools raise `ToolError` (see the `tool` decorator in `mcp_server.py`) or Claude would only see a generic error.
- **Auth.** The bearer token resolves to a principal with channel `claude`, so Claude acts as the person, with that person's roles ([`tokens`](../modules/svc-tokens.md)).
- **Coverage.** MCP covers the REST API except security, users, tokens, members and access, the SSE stream and project deletion. `backend/tests/test_mcp_coverage.py` maps every `/api` route to its tool or to a reason; a new tool needs a row in [mcp-tools](../mcp-tools.md) (`tests/test_docs_mcp_tools.py`).
- **Conventions.** Clearable arguments take `""`; omitted means unchanged. Deleting a board, column or field needs `confirm=true`. MCP tools never set a report webhook URL (they may only clear one).
- **Sessions.** The hooks and agents are described in [claude-sessions](claude-sessions.md); `make doctor` (`scripts/doctor.py`) checks the connection.

## Source and tests

Source:

- [`backend/app/mcp_server.py`](../../backend/app/mcp_server.py)
- [`.mcp.json`](../../.mcp.json)
- [`scripts/doctor.py`](../../scripts/doctor.py)
- [`scripts/claude_session_hook.py`](../../scripts/claude_session_hook.py)
- [`scripts/install_user_hooks.py`](../../scripts/install_user_hooks.py)

Module pages: [tokens](../modules/svc-tokens.md), [sessions](../modules/svc-sessions.md), [ui auth](../modules/ui-auth.md).

Interfaces:

- [REST API reference](../api/rest.md)
- MCP tools: the *Connection and roles* section of [mcp-tools](../mcp-tools.md)

Tests:

- [`backend/tests/test_mcp.py`](../../backend/tests/test_mcp.py)
- [`backend/tests/test_mcp_structure.py`](../../backend/tests/test_mcp_structure.py)
- [`backend/tests/test_mcp_coverage.py`](../../backend/tests/test_mcp_coverage.py)
- [`e2e/tests/tokens.spec.ts`](../../e2e/tests/tokens.spec.ts)
- [`tests/test_docs_mcp_tools.py`](../../tests/test_docs_mcp_tools.py)
- [`tests/test_mcp_json.py`](../../tests/test_mcp_json.py)
- [`tests/test_doctor.py`](../../tests/test_doctor.py)

Decisions: [ADR-0003](../adr/0003-authenticate-with-sessions-and-personal-tokens.md), [ADR-0009](../adr/0009-capture-claude-code-sessions-with-hooks.md).

See also: [claude-sessions](claude-sessions.md), [users-and-roles](users-and-roles.md).
