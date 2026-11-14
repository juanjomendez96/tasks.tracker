---
title: "Design: TT-039"
summary: "Status: G2+G3 approved by the main session on the maintainer's behalf (2026-11-07). ADR-0013 Accepted."
type: "spec"
status: "done"
tags: ["spec", "tt-039"]
aliases: ["TT-039"]
related: []
updated: 2026-11-07
---

# Design: TT-039

_Status: G2+G3 approved by the main session on the maintainer's behalf (2026-11-07). ADR-0013 Accepted._

## Approach

### Backend tests
- `conftest.py`: `worker_database(worker: str | None) -> str` returns `tracker_test` for no worker
  and `tracker_test_<worker>` for an id matching `gw\d+`; anything else raises `ValueError` (the name
  goes into `CREATE DATABASE`). The module computes `TEST_DB = worker_database(os.environ.get("PYTEST_XDIST_WORKER"))`
  before importing the app; the existing session fixture already creates the database when missing and
  rebuilds `public` from the models, now per worker.
- The xdist controller imports `conftest.py` too and rewrites `DATABASE_URL` to `tracker_test`;
  workers inherit that. So `database_urls(env, worker)` keeps the URL the run started with in
  `TRACKER_TEST_ADMIN_URL` and creates each worker database through it (found on PR #38's CI, where
  `tracker_test` does not exist).
- `test_migration.py` scratch databases are used by one test each, so they stay.
- `pyproject.toml`: `pytest-xdist` in the dev group; `addopts = "-n auto --maxprocesses=4"`.
- `Makefile`: `test: docker compose exec -e PYTEST_ADDOPTS api pytest` (a bare `-e NAME` forwards the
  host value when it is set, and nothing otherwise).
- CI: `uv run pytest -q` is unchanged and picks up `addopts`: 2 workers on the 2-vCPU runner.

### Browser tests
- `playwright.config.ts`: `fullyParallel: false` (files in parallel, a file's tests in order),
  `workers` from `E2E_WORKERS` with a default of 4, where a value ending in `%` is passed as a string
  and anything else as a number.
- `auth.ts` `createPerson`: username `e2e.<role>.<8 random base-36 chars>` instead of time plus a
  per-process counter.
- One run account per worker: `runFiles(slot)` in `auth.ts` gives `.auth/admin-<slot>.json` and
  `.auth/run-<slot>.json`, `slot` defaulting to `TEST_PARALLEL_INDEX` (set by Playwright in each worker,
  which also loads the config, so `use.storageState: runFiles().state` is per worker). `global-setup`
  and `global-teardown` take the `FullConfig` and loop `slot < config.workers`. `runAccount()`,
  `sessionApi()` and `canvas.spec.ts` use `runFiles()`.
- Projects: `chromium` (`grepInvert: /@alone/`) and `alone` (`grep: /@alone/`, `dependencies:
  ["chromium"]`, `workers: 1`). Tagged with `{ tag: "@alone" }`: the analytics 1,000-task test, the
  roadmap 500-task test and the canvas 300-note test. If a `chromium` test fails, the `alone` tests
  do not run (the run is red anyway).
- Fix at the cause, no file marked serial: the four test fixes of scope D9.

### Project keys
- `projects._build`: before reading the taken keys, `SELECT pg_advisory_xact_lock(<constant>)`, so a
  second creation waits until the first commits and then sees its key. The lock ends with the
  transaction (`create_project` commits at its end; `seed_first_project` too).
- After the rebase onto TT-041: `ensure_personal` makes a personal project the first time it is asked
  for, with its own read-the-keys-then-insert. It takes the same lock when no personal project exists
  yet, then looks again (another request of the same person may have made it meanwhile).

## Decisions
| Decision | Rationale | Rejected alternatives (one line each) | ADR |
|---|---|---|---|
| xdist, a database per worker | The ticket; per-worker isolation keeps the fixtures as they are. | A schema per worker: `search_path` per engine, more code. | ADR-0013 |
| Worker count in `addopts` | One place for make, check and CI; no workflow edit. | Flags in Makefile and ci.yml: two places to keep in step. | ADR-0013 |
| Files in parallel, not tests | Most of the gain, no reordering risk inside a file. | `fullyParallel: true`: needs every file order-independent; bounded by the slowest file anyway. | ADR-0013 |
| Advisory lock for keys | Two lines, no retry loop, also fixes the race for real users. | Retry on `IntegrityError`: needs a savepoint and a loop. Explicit random keys in the e2e helpers: hides a real race and misses projects made in the UI. | |
| Random suffix for e2e accounts | Unique across processes. | Worker index in the name: still needs the counter. | |
| An account per worker | Live events and Claude sessions are per account: workers stop disturbing each other. | Mark the live-update files serial: slower, hides the cause. | ADR-0013 |
| `@alone` project after the others | Speed budgets measure the app, not the other workers; the API is one process. | Looser budgets: weakens accepted requirements. A cheaper live stream: outside the ticket. | ADR-0013 |

## Software items and interfaces
| Item | Change | Interface / contract | Requirements |
|---|---|---|---|
| `backend/tests/conftest.py` | per-worker database | `worker_database(worker)` | REQ-TT-039-01 |
| `backend/pyproject.toml`, `Makefile` | xdist, `addopts`, `PYTEST_ADDOPTS` | `make test` | REQ-TT-039-02 |
| `e2e/playwright.config.ts`, `e2e/auth.ts`, `e2e/global-setup.ts`, `e2e/global-teardown.ts`, `e2e/helpers.ts` | workers, accounts per worker, `alone` project, unique names | `E2E_WORKERS`, `@alone` tag | REQ-TT-039-03 |
| `e2e/tests/analytics.spec.ts`, `roadmap.spec.ts`, `canvas.spec.ts`, `board-columns.spec.ts` | `@alone` tags; four test fixes (D9) | | REQ-TT-039-03 |
| `backend/app/services/projects.py` | advisory lock in `_build` | none | REQ-TT-039-04 |
| CLAUDE.md, README, `docs/samd/config.md` | commands | | REQ-TT-039-05 |

## SOUP changes
| Component | Version | Purpose | Known anomalies checked |
|---|---|---|---|
| `pytest-xdist` | `>=3.6` (3.8.0 installed; dev group, never imported by the app) | run backend tests on several processes | none relevant; test-only |
