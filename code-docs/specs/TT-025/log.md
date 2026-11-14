---
title: "Activity log: TT-025"
summary: "Append-only record of the phases, gates and agent work of TT-025."
type: "spec"
status: "done"
tags: ["spec", "tt-025"]
aliases: ["TT-025"]
related: []
updated: 2026-11-03
---

# Activity log: TT-025

_Append-only. Add a row when something happens, not afterwards. Never edit or delete earlier rows; correct with a new row._

| Timestamp (UTC) | Phase | Actor | Action | Artifact |
|---|---|---|---|---|
| 2026-11-03T19:00Z | 0 | claude (claude-opus-5-5) | Ticket TT-025 created at the maintainer's request, with the causes found (MCP token rejected since v0.0.7, web id stored instead of the Claude Code id, capture relying on the model) | tracker |
| 2026-11-03T19:10Z | 1 | maintainer | Decisions D1 to D7 taken (hooks + MCP, Claude Code UUID, links to the latest open session of the same person, paths only, no backfill, same token, 12 h) | scope.md |
| 2026-11-03T19:20Z | 0-3 | claude (claude-opus-5-5) | Worktree `../tasks.tracker-tt-025`, branch `fix/tt-025-claude-sessions`; spec drafted (15 requirements, 4 risks, 9 tasks); S1 to S3 proposed; ADR-0009 drafted (Proposed); migration needed | specs/TT-025/, docs/adr/0009 |
| 2026-11-03T19:20Z | 1-3 | pending | G1 and G2+G3 waiting for maintainer approval | scope.md, requirements.md, risk.md, design.md, tasks.md |
| 2026-11-03T20:10Z | 1 | maintainer | G1 approved (scope with D1 to D7 and S1 to S4) | scope.md |
| 2026-11-03T20:10Z | 2+3 | maintainer | G2+G3 approved (Class A, one approval); ADR-0009 may be set to Accepted | requirements.md, risk.md, design.md, tasks.md, docs/adr/0009 |
| 2026-11-03T20:40Z | 4 | claude (claude-opus-5-5) | Task 1: hook fields checked against code.claude.com/docs/en/hooks: stdin has session_id, transcript_path, cwd, hook_event_name; SessionStart adds source (startup/resume/clear/compact/fork) and an optional model; SessionEnd adds reason (clear/resume/logout/prompt_input_exit/other); Stop has no matcher; output hookSpecificOutput.hookEventName + additionalContext; CLAUDE_PROJECT_DIR exported to hooks. No Claude Code version in the input: sent as null unless the environment provides it. SessionEnd hooks share a 1.5 s budget by default, so its hook gets an explicit timeout. Field names match the spec | specs/TT-025/design.md |
| 2026-11-03T20:45Z | 4 | claude (claude-opus-5-5) | Tasks 1 and 2 built together (migration, model and the service rules they need): pg_dump of the tt-025 stack DB, migration 0014_session_owner_and_fields (applied to the tt-025 stack only), 5 tests seen failing, then passing; MCP start_session gains web_session_id; two internal helpers listed in the principal rule test. Tests fixed on the way: the first end must carry a reason; the status test ages the session rather than the clock (the test sign-in expires after 12 h) | backend/ |
| 2026-11-03T20:55Z | 4 | claude (claude-opus-5-5) | Task 3: owner access test seen failing (another member could add a note), then passing. Clarified in the build: a start with another owner's session id is refused (no taking a session over), and sessions recorded before owners existed (no user_id) stay writable as before | backend/app/services/sessions.py |
| 2026-11-03T21:10Z | 4 | claude (claude-opus-5-5) | Task 4: automatic link test seen failing (nothing linked), then passing. Links live in a small services/session_links.py called by the task and comment services before their commit (avoids a circular import between sessions and tasks); it also moves the session's last_active_at (REQ-04, owner changes on the claude channel). Full suite 277 passed | backend/app/services |
| 2026-11-03T21:30Z | 4 | claude (claude-opus-5-5) | Task 5: hook script tests (8, stdlib unittest with a fake tracker) seen failing (no script), then passing. Found on the way: the host runs Python 3.9, where datetime.UTC does not exist; the import crashed before the safety net and exited 1, so the script uses timezone.utc and only stdlib names that 3.9 has. A project the tracker refuses (404) is retried without a project and logged | scripts/claude_session_hook.py, tests/test_claude_session_hook.py |
| 2026-11-03T21:45Z | 4 | claude (claude-opus-5-5) | Task 6: doctor and settings tests (6) seen failing, then passing (one test bug fixed: 'ok' also matches inside 'token'). Hooks run with a 5 s timeout each (SessionEnd's default budget is 1.5 s; the script keeps its own 2 s). The hooks live only in the repo's .claude/settings.json; nothing is installed in the user's own settings | .claude/settings.json, .tasks-tracker.json, scripts/doctor.py, Makefile, tests/test_doctor.py |
| 2026-11-03T22:15Z | 4 | claude (claude-opus-5-5) | Tasks 7 and 8 built together (they share the session types and status labels): 3 Playwright tests and 1 pytest seen failing, then passing. The e2e tests run the real hook script against the tt-025 API and make Claude create a task through MCP, so the automatic link and both screens are checked end to end. New GET /api/tasks/{id}/sessions; the list's since/until filters are calendar days (until inclusive). Session tasks stay plain titles: there is no task route to link to (no new route added) | frontend/, backend/app/api, e2e/tests/sessions.spec.ts |
| 2026-11-03T22:40Z | 5 | claude (claude-opus-5-5) | Task 9 docs: README (connect Claude, make doctor, automatic sessions), CLAUDE.md, docs/data-model.md, docs/mcp-tools.md. Verification: pytest 278, unittest 49, e2e 95/96 then 96/96 (one known flaky test from TT-012, fixed on the TT-017 branch); migration 0014 round trip on the tt-025 DB | verification.md |
| 2026-11-03T22:40Z | 6 | pending | G4 waiting for maintainer approval | verification.md |
| 2026-11-03T21:20Z | 6 | maintainer | G4 approved (docs, PR summary and verification); PR may be created and merged | verification.md |
- 2026-11-03: merged main (v0.0.21: TT-017/018/019/022/026) into the branch; only the traceability matrix conflicted (regenerated). Backend 319 passed, unit OK, tsc clean, `alembic upgrade head` + `check` clean; e2e 107/108 (user-access "added to several projects" failed once, error overwritten by the rerun; the spec then passed 27/27 over 3 repeats).
