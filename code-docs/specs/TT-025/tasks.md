---
title: "Tasks: TT-025"
summary: "The ordered build tasks of TT-025, each with its requirements and tests."
type: "spec"
status: "done"
tags: ["spec", "tt-025"]
aliases: ["TT-025"]
related: []
updated: 2026-11-03
---

# Tasks: TT-025

_Ordered; one red-green-refactor cycle and one commit each. Status: all tasks done; G4 pending._

| # | Task | Requirements | Tests | Status |
|---|---|---|---|---|
| 1 | Check the hook fields against the Claude Code hooks docs; migration (pg_dump first) and model: owner and new fields | REQ-TT-025-02, REQ-TT-025-06 | TEST-TT-025-02, TEST-TT-025-06 | done |
| 2 | Service: idempotent start/resume, end with reason, activity, status with the 12 h rule | REQ-TT-025-02, REQ-TT-025-03, REQ-TT-025-04, REQ-TT-025-05 | TEST-TT-025-02, TEST-TT-025-03, TEST-TT-025-04, TEST-TT-025-05 | done |
| 3 | Owner-based access | REQ-TT-025-06 | TEST-TT-025-06 | done |
| 4 | Automatic links from task, move, comment and PR changes on the claude channel | REQ-TT-025-07 | TEST-TT-025-07 | done |
| 5 | Hook script: start/end/stop, additionalContext, project mapping, timeout, exit 0, log without token, no transcript reads | REQ-TT-025-01, REQ-TT-025-08, REQ-TT-025-09, REQ-TT-025-10, REQ-TT-025-11, REQ-TT-025-12 | TEST-TT-025-01, TEST-TT-025-08, TEST-TT-025-09, TEST-TT-025-10, TEST-TT-025-11, TEST-TT-025-12 | done |
| 6 | `.claude/settings.json` hooks, `.tasks-tracker.json`, `make doctor` | REQ-TT-025-13 | TEST-TT-025-13 | done |
| 7 | Sessions page: ids, resume command, status, filters | REQ-TT-025-14 | TEST-TT-025-14 | done |
| 8 | Sessions on the task dialog | REQ-TT-025-15 | TEST-TT-025-15 | done |
| 9 | Docs: README "Connect Claude", CLAUDE.md, docs/data-model.md, docs/mcp-tools.md; ADR-0009 accepted at G3 | all (documentation) | none (trace check) | done |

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
