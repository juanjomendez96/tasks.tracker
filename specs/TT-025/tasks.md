# Tasks: TT-025

_Ordered; one red-green-refactor cycle and one commit each. Status: waiting for G1 and G2+G3._

| # | Task | Requirements | Tests | Status |
|---|---|---|---|---|
| 1 | Check the hook fields against the Claude Code hooks docs; migration (pg_dump first) and model: owner and new fields | REQ-TT-025-02, REQ-TT-025-06 | TEST-TT-025-02, TEST-TT-025-06 | todo |
| 2 | Service: idempotent start/resume, end with reason, activity, status with the 12 h rule | REQ-TT-025-02, REQ-TT-025-03, REQ-TT-025-04, REQ-TT-025-05 | TEST-TT-025-02, TEST-TT-025-03, TEST-TT-025-04, TEST-TT-025-05 | todo |
| 3 | Owner-based access | REQ-TT-025-06 | TEST-TT-025-06 | todo |
| 4 | Automatic links from task, move, comment and PR changes on the claude channel | REQ-TT-025-07 | TEST-TT-025-07 | todo |
| 5 | Hook script: start/end/stop, additionalContext, project mapping, timeout, exit 0, log without token, no transcript reads | REQ-TT-025-01, REQ-TT-025-08, REQ-TT-025-09, REQ-TT-025-10, REQ-TT-025-11, REQ-TT-025-12 | TEST-TT-025-01, TEST-TT-025-08, TEST-TT-025-09, TEST-TT-025-10, TEST-TT-025-11, TEST-TT-025-12 | todo |
| 6 | `.claude/settings.json` hooks, `.tasks-tracker.json`, `make doctor` | REQ-TT-025-13 | TEST-TT-025-13 | todo |
| 7 | Sessions page: ids, resume command, status, filters | REQ-TT-025-14 | TEST-TT-025-14 | todo |
| 8 | Sessions on the task dialog | REQ-TT-025-15 | TEST-TT-025-15 | todo |
| 9 | Docs: README "Connect Claude", CLAUDE.md, docs/data-model.md, docs/mcp-tools.md; ADR-0009 accepted at G3 | all (documentation) | none (trace check) | todo |

## Test plan
| Test | Kind | Verifies |
|---|---|---|
| TEST-TT-025-01 | unittest (`tests/test_claude_session_hook.py`, fake HTTP server) | REQ-TT-025-01 |
| TEST-TT-025-02 | pytest | REQ-TT-025-02 |
| TEST-TT-025-03 | pytest | REQ-TT-025-03 |
| TEST-TT-025-04 | pytest | REQ-TT-025-04 |
| TEST-TT-025-05 | pytest (`frozen_clock`) | REQ-TT-025-05 |
| TEST-TT-025-06 | pytest | REQ-TT-025-06 |
| TEST-TT-025-07 | pytest | REQ-TT-025-07 |
| TEST-TT-025-08 | unittest | REQ-TT-025-08 |
| TEST-TT-025-09 | unittest (down, slow, 401, 500, bad stdin) | REQ-TT-025-09 |
| TEST-TT-025-10 | unittest (token never in outputs or log) | REQ-TT-025-10 |
| TEST-TT-025-11 | unittest | REQ-TT-025-11 |
| TEST-TT-025-12 | unittest | REQ-TT-025-12 |
| TEST-TT-025-13 | unittest (`tests/test_doctor.py`) | REQ-TT-025-13 |
| TEST-TT-025-14 | Playwright (`e2e/tests/sessions.spec.ts`) | REQ-TT-025-14 |
| TEST-TT-025-15 | Playwright | REQ-TT-025-15 |
