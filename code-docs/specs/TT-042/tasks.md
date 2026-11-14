---
title: "Tasks: TT-042"
summary: "The ordered build tasks of TT-042, each with its requirements and tests."
type: "spec"
status: "done"
tags: ["spec", "tt-042"]
aliases: ["TT-042"]
related: []
updated: 2026-11-07
---

# Tasks: TT-042

_Ordered; one red-green-refactor cycle each; one commit for the task. Status: approved at G3._

| # | Task | Requirements | Tests | Status |
|---|---|---|---|---|
| 1 | Tests for `step_env` and for `runner` under `GIT_DIR` (seen failing), then `GIT_LOCAL_VARS`, `step_env`, `runner(env=…)`; the unit suite through `runner` with `GIT_DIR` set; CLAUDE.md note | REQ-TT-042-01, 02 | TEST-TT-042-01, 02 | done |
| 2 | Push TT-038's branch normally; the hook passes `unit` and e2e | REQ-TT-042-02 | none (recorded run) | todo |

## Test plan
| Test | Where | Verifies |
|---|---|---|
| TEST-TT-042-01 | `tests/test_pre_push.py` | REQ-TT-042-01 |
| TEST-TT-042-02 | `tests/test_pre_push.py` | REQ-TT-042-02 |
