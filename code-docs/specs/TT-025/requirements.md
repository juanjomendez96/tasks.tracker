---
title: "Requirements: TT-025"
summary: "Requirements of TT-025: Record a session when Claude Code starts; Start and resume are idempotent; End a session and 12 more."
type: "spec"
status: "done"
tags: ["spec", "tt-025"]
aliases: ["TT-025"]
related: []
updated: 2026-11-03
---

# Requirements: TT-025

_EARS wording. Status: draft for gate G2. Total: 15 requirements._

### REQ-TT-025-01: Record a session when Claude Code starts
- **Statement:** WHEN Claude Code starts or resumes a session in a repository with the hook installed, the hook shall register the session with the tracker using the Claude Code `session_id`, `cwd`, `transcript_path`, start `source`, git branch, git commit, model and Claude Code version.
- **Type:** functional
- **Source:** scope.md D1, D2
- **Acceptance criteria:**
  - `POST /api/sessions` receives `external_session_id` = the hook's `session_id` (a UUID), not a claude.ai id.
  - Missing optional values (no git, unknown model) are sent as null, never guessed.

### REQ-TT-025-02: Start and resume are idempotent
- **Statement:** WHEN a session is started with an `external_session_id` that already exists, the system shall reuse that record, clear `ended_at` and `end_reason`, update the changed fields, and keep its notes, summary and links.
- **Type:** data integrity
- **Source:** scope.md
- **Acceptance criteria:**
  - Two starts with the same id give one record; `start_source` holds the latest source.

### REQ-TT-025-03: End a session
- **Statement:** WHEN Claude Code ends a session, the hook shall end it in the tracker with the end `reason`, and the system shall set `ended_at` and `end_reason` and keep any summary written by the model.
- **Type:** functional
- **Source:** scope.md
- **Acceptance criteria:**
  - Ending twice keeps the first `ended_at`.

### REQ-TT-025-04: Last active
- **Statement:** WHEN the hook reports a Stop event, or the owner changes a task on the `claude` channel while the session is open, the system shall set the session's `last_active_at` to now.
- **Type:** functional
- **Source:** scope.md S2
- **Acceptance criteria:**
  - `last_active_at` never moves backwards.

### REQ-TT-025-05: Session status
- **Statement:** The system shall report a session's status as `ended` when `ended_at` is set, `not_closed` when it is open and its last activity (or start) is more than 12 hours ago, and `open` otherwise.
- **Type:** functional
- **Source:** scope.md D7
- **Acceptance criteria:**
  - Tested with a frozen clock at 11 h 59 min and 12 h 01 min.

### REQ-TT-025-06: Owner and access
- **Statement:** WHEN a session is started, the system shall record the caller as its owner; reading a session shall follow the rules of its project (or, without a project, its owner and application admins), and only the owner may add notes, end it or link tasks to it.
- **Type:** security
- **Source:** scope.md S1; RISK-TT-025-03 control
- **Acceptance criteria:**
  - Another person's note, end or link on the session gets 403; a session of a project you cannot see is 404.
  - Auditors cannot start sessions (existing rule kept).

### REQ-TT-025-07: Link tasks automatically
- **Statement:** WHEN the owner creates, updates, moves, comments on or adds a pull request to a task on the `claude` channel, the system shall link that task to the owner's most recent open session with relation `created` (create), `completed` (move into a done column) or `worked_on` (anything else), once per relation.
- **Type:** functional
- **Source:** scope.md D3
- **Acceptance criteria:**
  - With two open sessions of the same owner, the one with the latest `last_active_at` (then latest start) gets the link.
  - Changes on the `ui` or `api` channel, or by another person, link nothing.
  - With no open session, nothing is linked and the change succeeds.
  - A `not_closed` session counts as open for linking only within its 12 h window, i.e. a `not_closed` session receives no links.

### REQ-TT-025-08: Tell the model its session id
- **Statement:** WHEN the session is registered at SessionStart, the hook shall return `additionalContext` stating the tracker session id (the Claude Code session id) to use with the MCP session tools.
- **Type:** functional
- **Source:** scope.md D1
- **Acceptance criteria:**
  - The output is valid hook JSON with `hookSpecificOutput.hookEventName = "SessionStart"`.

### REQ-TT-025-09: The hook never gets in the way
- **Statement:** The hook shall finish within 2 seconds, exit with status 0 in every case, and print nothing but its JSON output, so Claude Code always starts and works normally.
- **Type:** safety
- **Source:** scope.md; RISK-TT-025-02 control
- **Acceptance criteria:**
  - With the tracker down, slow (5 s), returning 401 or 500, or with bad stdin, the hook exits 0 within 2.5 s.

### REQ-TT-025-10: Local log without secrets
- **Statement:** IF the hook cannot record a session, THEN it shall append one line with the time, the event, the session id and the reason to `~/.claude/tasks-tracker-hook.log`, and shall never write the token or an Authorization header anywhere.
- **Type:** security
- **Source:** RISK-TT-025-01 control
- **Acceptance criteria:**
  - A test scans the log and stdout/stderr for the token value: never found.
  - Without `TRACKER_API_TOKEN` the reason says the variable is missing.

### REQ-TT-025-11: Project from the repository
- **Statement:** WHEN `.tasks-tracker.json` with a `project` slug exists at the repository root, the hook shall send that project; otherwise it shall send no project.
- **Type:** functional
- **Source:** scope.md S3
- **Acceptance criteria:**
  - An unknown or invisible project makes the start fall back to no project (the session is still recorded).

### REQ-TT-025-12: Store paths, never content
- **Statement:** The system shall store the transcript path and the working directory as given, and shall never read or store transcript content.
- **Type:** privacy
- **Source:** scope.md D4; RISK-TT-025-04 control
- **Acceptance criteria:**
  - The hook script never opens the transcript file (test with a path that does not exist).

### REQ-TT-025-13: Doctor check
- **Statement:** WHEN the person runs `make doctor`, the system shall report whether `TRACKER_API_TOKEN` is set, whether the API is reachable, whether the token is accepted, and whether the hooks are configured, each with how to fix it, without printing the token.
- **Type:** usability
- **Source:** scope.md
- **Acceptance criteria:**
  - Exit status 0 when all pass, 1 otherwise.

### REQ-TT-025-14: Sessions page
- **Statement:** The Sessions page shall show for each session its Claude Code id and the `claude --resume <id>` command (each with a copy button), status, start, end or last active, duration, project, branch and commit, model, tasks touched grouped by relation, notes and summary, and shall filter by project, branch, status and date range kept in the URL.
- **Type:** usability
- **Source:** scope.md
- **Acceptance criteria:**
  - Copy puts the exact command on the clipboard.
  - A `not_closed` session is marked as such.

### REQ-TT-025-15: Sessions on the task dialog
- **Statement:** The task dialog shall list the sessions that touched the task, newest first, with relation, status and date, each opening the session on the Sessions page.
- **Type:** usability
- **Source:** scope.md
- **Acceptance criteria:**
  - A task with no sessions shows nothing extra.
