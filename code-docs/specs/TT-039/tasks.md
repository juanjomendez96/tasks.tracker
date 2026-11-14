---
title: "Tasks: TT-039"
summary: "The ordered build tasks of TT-039, each with its requirements and tests."
type: "spec"
status: "done"
tags: ["spec", "tt-039"]
aliases: ["TT-039"]
related: []
updated: 2026-11-07
---

# Tasks: TT-039

_Ordered; one red-green-refactor cycle each. Status: G3 approved by the main session on the maintainer's behalf (2026-11-07)._

| # | Task | Requirements | Tests | Status |
|---|---|---|---|---|
| 1 | pytest: `worker_database` for none, `gw0`, `gw11` and a bad id; seen failing (no function). Then `conftest.py` | REQ-TT-039-01 | TEST-TT-039-01 | done |
| 2 | unittest reading `backend/pyproject.toml`, `Makefile` (`make -n test`) and `ci.yml`: xdist, `addopts`, `PYTEST_ADDOPTS`, no matrix; seen failing. Then xdist, `addopts`, Makefile; rebuild the api image; measure `make test` | REQ-TT-039-02 | TEST-TT-039-02 | done |
| 3 | pytest: two concurrent `create_project` calls with the same derived key both succeed; seen failing (unique violation). Then the advisory lock | REQ-TT-039-04 | TEST-TT-039-04 | done |
| 4 | unittest reading `playwright.config.ts`: no `workers: 1`, `E2E_WORKERS`, default 4, `fullyParallel: false`; seen failing. Then the config and `createPerson` names; run the suite in parallel three times green, fix shared state; measure `make e2e` | REQ-TT-039-03 | TEST-TT-039-03 | done |
| 4b | Found by the parallel runs (scope D7-D9): unittest for an account per worker and the `alone` project; seen failing. Then `runFiles`, setup and teardown per worker, the `alone` project and tags, the four test fixes | REQ-TT-039-03 | TEST-TT-039-03 | done |
| 5 | unittest: CLAUDE.md and README name `E2E_WORKERS` and `PYTEST_ADDOPTS`; seen failing. Then the docs | REQ-TT-039-05 | TEST-TT-039-05 | done |
| 6 | `make check`, verification.md, trace check | all | all | done |

## Test plan
| Test | Where | Verifies |
|---|---|---|
| TEST-TT-039-01 | `backend/tests/test_parallel.py` | REQ-TT-039-01 |
| TEST-TT-039-02 | `tests/test_parallel_tests.py` (+ timing) | REQ-TT-039-02 |
| TEST-TT-039-03 | `tests/test_parallel_tests.py` (+ three parallel runs, timing) | REQ-TT-039-03 |
| TEST-TT-039-04 | `backend/tests/test_parallel.py` | REQ-TT-039-04 |
| TEST-TT-039-05 | `tests/test_parallel_tests.py` | REQ-TT-039-05 |
