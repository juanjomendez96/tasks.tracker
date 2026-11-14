---
title: "Requirements: TT-039"
summary: "Requirements of TT-039: One test database per backend worker; The backend suite runs on several workers by default; The browser suite runs spec files on several workers and 2 more."
type: "spec"
status: "done"
tags: ["spec", "tt-039"]
aliases: ["TT-039"]
related: []
updated: 2026-11-07
---

# Requirements: TT-039

_EARS wording. Status: G2 approved by the main session on the maintainer's behalf (2026-11-07). Total: 5 requirements._

### REQ-TT-039-01: One test database per backend worker
- **Statement:** WHEN the backend suite runs under `pytest-xdist`, each worker shall use its own database named `tracker_test_<worker id>` (and `tracker_test` without xdist), create it when missing and rebuild its schema from the models at the start of the session.
- **Type:** functional (verification)
- **Source:** ticket, Expected outcome (Backend); scope.md D1
- **Acceptance criteria:**
  - The database name for worker `gw3` is `tracker_test_gw3`, for no worker `tracker_test`; any other worker id is refused.
  - Workers create their databases through the URL the run started with, so a server without `tracker_test` (CI) works.
  - The full suite passes with several workers.

### REQ-TT-039-02: The backend suite runs on several workers by default
- **Statement:** The backend pytest configuration shall run the tests on `-n auto` workers capped at 4, so `make test`, `make check` and the CI backend job run in parallel with no workflow change; `make test` shall pass the host's `PYTEST_ADDOPTS` to pytest so that `-n 0` (or another count) overrides it.
- **Type:** performance
- **Source:** ticket, Expected outcome; scope.md D2
- **Acceptance criteria:**
  - `backend/pyproject.toml` lists `pytest-xdist` in the dev group and its `addopts` contain `-n auto` and `--maxprocesses=4`; `make -n test` shows `-e PYTEST_ADDOPTS`; `ci.yml` keeps three jobs and no `matrix`.
  - `make test` is faster than the 31 s measured before (verification.md).

### REQ-TT-039-03: The browser suite runs spec files on several workers
- **Statement:** The Playwright configuration shall run spec files in parallel on 4 workers by default, or on `E2E_WORKERS` (a number or a percentage) when it is set, keeping the tests of one file in order on one worker; each worker shall act as its own run account; and tests tagged `@alone` (speed budgets, hundreds of seeded tasks) shall run after the others on one worker.
- **Type:** performance
- **Source:** ticket, Expected outcome (Browser tests); scope.md D3, D4, D7, D8
- **Acceptance criteria:**
  - `playwright.config.ts` has no top-level `workers: 1`, reads `E2E_WORKERS`, defaults to 4 and has `fullyParallel: false`; an `alone` project greps `@alone`, depends on `chromium` and has `workers: 1`; the analytics, roadmap and canvas speed tests are tagged; global setup and teardown loop over `config.workers` accounts picked by `TEST_PARALLEL_INDEX`.
  - The full suite passes three times in a row in parallel, and `make e2e` is faster than the 283 s measured before (verification.md).

### REQ-TT-039-04: Projects created at the same moment get distinct keys
- **Statement:** WHEN two projects whose names derive the same key are created at the same time, the system shall create both, each with its own key, instead of failing one request.
- **Type:** functional (data integrity)
- **Source:** scope.md D5 (found while checking the browser tests for shared state)
- **Acceptance criteria:**
  - Two concurrent `create_project` calls in separate sessions, for "Alpha Beta One" and "Alpha Beta Other", both succeed with keys `ABO` and `ABO2`.
  - The same for two personal projects made at once (TT-041's `ensure_personal`) for `same.name1` and `same.name2`: keys `SAMENAME` and `SAMENAME2`.

### REQ-TT-039-05: The documented commands match
- **Statement:** CLAUDE.md and README shall say that `make test` and `make e2e` run in parallel and how to change the worker count (`PYTEST_ADDOPTS`, `E2E_WORKERS`).
- **Type:** documentation
- **Source:** AGENTS.md definition of done
- **Acceptance criteria:**
  - A unit test finds `E2E_WORKERS` and `PYTEST_ADDOPTS` in CLAUDE.md and README.
