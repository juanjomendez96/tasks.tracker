---
title: "Requirements: TT-027"
summary: "Requirements of TT-027: Record each background agent as a session under its parent; End a background agent with where it worked; Worktrees find the repository's project and 5 more."
type: "spec"
status: "done"
tags: ["spec", "tt-027"]
aliases: ["TT-027"]
related: []
updated: 2026-11-03
---

# Requirements: TT-027

_EARS wording. Status: G2 approved by the maintainer on 2026-11-03. Total: 8 requirements._

### REQ-TT-027-01: Record each background agent as a session under its parent
- **Statement:** WHEN a subagent starts, the hook shall register a session with the subagent's `agent_id` as its id, its `agent_type`, the parent's `session_id`, `cwd`, git branch and commit; the system shall link it to the parent session and give it the parent's project when none is sent.
- **Type:** functional
- **Source:** scope.md D1
- **Acceptance criteria:**
  - `POST /api/sessions` with `parent_session_id` stores `parent_id` and `agent_type`; `SessionOut` returns both.
  - Without a project of its own, the agent session has the parent's project.
  - A parent that does not exist, or that belongs to someone else, is refused (404 / 403) and nothing is stored.

### REQ-TT-027-02: End a background agent with where it worked
- **Statement:** WHEN a subagent stops, the hook shall end its session with reason `subagent_stop` and the `cwd`, git branch, git commit and agent transcript path at that moment; the system shall store those values.
- **Type:** functional
- **Source:** scope.md D1, D3
- **Acceptance criteria:**
  - An agent that worked in a worktree shows that worktree's path and branch after it stops.
  - The agent's final message is never sent or stored (paths only, TT-025 D4).

### REQ-TT-027-03: Worktrees find the repository's project
- **Statement:** WHERE `.tasks-tracker.json` is missing in the session's directory, the hook shall read it from the main repository of the git worktree (`git rev-parse --git-common-dir`).
- **Type:** functional
- **Source:** scope.md D2
- **Acceptance criteria:**
  - A session started in a worktree whose branch has no marker file gets the main repository's project.

### REQ-TT-027-04: A user-level hook, never twice
- **Statement:** WHEN the hook runs from the user settings (`--user`), it shall do nothing in a repository without `.tasks-tracker.json` (here or in its main repository), and nothing where the project's `.claude/settings.json` already runs the session hook; otherwise it shall behave as the project hook.
- **Type:** functional
- **Source:** scope.md D2
- **Acceptance criteria:**
  - Other repositories: no request is made.
  - A checkout with the project hook: the user-level copy makes no request.
  - An old-branch worktree of this repository (no project hook): the user-level copy records the session with the project.

### REQ-TT-027-05: Install the user-level hook safely
- **Statement:** WHEN `make install-user-hooks` runs, the installer shall add the session hook (with `--user` and an absolute script path) for SessionStart, SessionEnd, Stop, SubagentStart and SubagentStop to `~/.claude/settings.json`, keeping every other setting and hook, writing a backup first, and doing nothing more on a second run.
- **Type:** safety
- **Source:** scope.md D2
- **Acceptance criteria:**
  - Existing keys and hooks are unchanged; a second run changes nothing; a backup file is written when the file existed.
  - `make doctor` says whether the user-level hook is installed.

### REQ-TT-027-06: The project hook covers background agents
- **Statement:** The project's `.claude/settings.json` shall run the session hook on SubagentStart and SubagentStop too.
- **Type:** functional
- **Source:** scope.md D1
- **Acceptance criteria:**
  - `make doctor` checks the five events.

### REQ-TT-027-07: Sessions page shows agents and worktrees
- **Statement:** The Sessions page shall show each session's worktree path and branch, and list a session's agents nested under it with their type, status, branch and worktree.
- **Type:** functional (UI)
- **Source:** scope.md D3
- **Acceptance criteria:**
  - An agent session appears under its parent, not as a separate top-level row, when the parent is listed.

### REQ-TT-027-08: Documentation
- **Statement:** README, CLAUDE.md and `docs/data-model.md` shall describe agent sessions, the worktree fallback and the user-level hook.
- **Type:** documentation
- **Source:** AGENTS.md definition of done
- **Acceptance criteria:**
  - README "Connect Claude" mentions `make install-user-hooks`.
