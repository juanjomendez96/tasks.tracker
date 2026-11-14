---
title: "Scope: TT-039 Run backend tests and browser tests in parallel"
summary: "Change type: improvement (released as fix:, patch). Ticket: TT-039. Status: G1 approved by the main session on the maintainer's behalf (overnight delegation, 2026-11-07)."
type: "spec"
status: "done"
tags: ["spec", "tt-039"]
aliases: ["TT-039"]
related: []
updated: 2026-11-07
---

# Scope: TT-039 Run backend tests and browser tests in parallel

_Change type: improvement (released as `fix:`, patch). Ticket: TT-039. Status: G1 approved by the main
session on the maintainer's behalf (overnight delegation, 2026-11-07)._

## Goal
`make test` and `make e2e` (and so the pre-push hook and `make check`) run one test at a time. Since
TT-035 the browser suite runs before every push, so its length is the developer's waiting time. Run both
suites on several workers, safely, without making CI slower or more expensive.

## Measured before (stack `tt-039`, 12-core laptop, other agents' stacks running)
- `make test`: 31 s wall (pytest 430 passed in 29.6 s).
- `make e2e`: 283 s wall (Playwright 145 passed in 4.7 min). Sum of test times 276 s; the largest file
  (`analytics.spec.ts`) is 50 s, then `roadmap.spec.ts` 31 s, `canvas.spec.ts` 25 s, `roadmap-fill.spec.ts` 24 s.

## Decisions (taken by the building agent inside the ticket's scope; G1 approved by the main session)
| # | Question | Options | Decision |
|---|---|---|---|
| D1 | Backend parallelism | (a) `pytest-xdist`, one database per worker (`tracker_test_gw0`, ...), each built from the models; (b) one database, a schema per worker | **(a)**, as the ticket says. A database per worker keeps `DROP SCHEMA public` and `TRUNCATE` per worker unchanged. |
| D2 | Where the worker count is set | (a) `addopts` in `backend/pyproject.toml` (`-n auto --maxprocesses=4`), so `make test`, `make check` and the CI backend job all get it with no workflow change; (b) flags in the Makefile and in `ci.yml` | **(a)**: one place, no new CI step or job. `-n auto` is 2 on GitHub's 2-vCPU private runner, at most 4 on a laptop (Postgres connections, other stacks). Override with `PYTEST_ADDOPTS="-n 0"` (or another `-n`), which `make test` passes into the container. |
| D3 | Browser parallelism | (a) spec files in parallel (`fullyParallel: false`, 4 workers), the tests of one file in order in one worker; (b) `fullyParallel: true`, every test on any worker | **(a)**. 26 of 36 files share one seeded project or accounts across their tests (`beforeAll`) and several tests in a file build on the previous one (e.g. Sessions, Canvas). With (b) each file would have to be proven order-independent and seed once per worker, for little more: the bound is the slowest file (50 s, mostly one 1,000-task test), and 276 s over 4 workers is about 70 s. |
| D4 | Browser worker count | (a) 4, override with `E2E_WORKERS` (a number or a percentage); (b) `50%` | **(a)**: 50% is 6 on this laptop, each worker a Chromium plus load on the shared Vite dev server and API; 4 is safe and the measured gain beyond it is small. |
| D5 | Shared state found when files run at the same time | fix the cause; mark a file serial only when it cannot be fixed | (1) `createPerson` names accounts `e2e.<role>.<ms><counter>`: two workers in the same millisecond make the same name. Use a random suffix. (2) Two projects created at the same moment can derive the same key (`make_key` reads the taken keys, then inserts): one request fails with a unique violation. Serialise project creation with a transaction-scoped advisory lock in the backend (a real race, also reachable by two people or Claude sessions creating projects at once). |
| D7 | Live events between files (found in the first parallel runs, 2026-11-06T23:35Z to 23:45Z) | (a) one run account per worker; (b) mark the files with live-update tests serial | **(a)**, as the ticket suggests. With one shared run account every page of every worker received every other file's events (the account is admin of all their projects) and refetched: canvas and board pages missed their own updates within the 1 s budget and a menu lost focus. `global-setup` makes `config.workers` accounts; each worker picks its own by `TEST_PARALLEL_INDEX`. |
| D8 | Tests that time the app or seed hundreds of tasks (analytics 1,000 tasks, roadmap 500, canvas 300 notes) | (a) tag them `@alone` and run them after the others on one worker (a second Playwright project with `dependencies` and `workers: 1`); (b) loosen their budgets; (c) make the live stream cheaper | **(a)**. A `/health` probe during the parallel run showed the single API process stalling for 300-1,200 ms while the 1,000-task test seeded (every live event is checked against the database once per open stream); those tests' own one-second budgets failed too. (b) weakens accepted requirements; (c) changes the stream's per-event permission check, outside this ticket (noted as a risk). |
| D9 | Tests that assumed nothing else runs | fix the assertion | `roadmap.spec.ts` read the milestones right after a click: `expect.poll` (as CLAUDE.md asks). `canvas.spec.ts` asserted that panning sends no request at all: a project deleted by another file is told to every page, which refetches the project list; it now asserts that nothing is saved and the canvas is not reloaded. `board-columns.spec.ts` cleared the WIP limit before the board had refetched the saved 3, so the dialog compared with a stale copy and sent nothing: it now waits until the lane shows "(limit 3)" (the dialog's compare-with-the-board's-copy is an old UI race, noted as an idea, not changed here). `roadmap.spec.ts` dragged a bar's end right after moving its start, before the page showed the new start: it now waits for `data-start`, as it already did for `data-end`. |
| D6 | ADR | (a) ADR-0013 for the new test dependency (`pytest-xdist`) and parallel runs; (b) none | **(a)**: it adds a third-party component (SOUP) and changes how verification runs. |

## In scope
- `pytest-xdist` in the backend dev dependencies; `conftest.py` picks the database from `PYTEST_XDIST_WORKER`.
- `addopts = "-n auto --maxprocesses=4"`; `make test` passes `PYTEST_ADDOPTS` through.
- `e2e/playwright.config.ts`: 4 workers by default, `E2E_WORKERS` override, files in parallel.
- The two collisions of D5, each with a test; per-worker run accounts (D7); `@alone` tests (D8); the two test fixes of D9.
- Docs: CLAUDE.md (commands, browser tests), README (testing), `docs/samd/config.md` (run tests).
- Before and after timings in `verification.md`; the full browser suite green in parallel three times.

## Out of scope
- `fullyParallel: true` (D3 (b)): a follow-up if the suite grows; it needs each file made order-independent.
- Running e2e in CI, new CI jobs or matrix entries (ADR-0011; Actions minutes).
- A cheaper live stream (one permission check per burst instead of per event): an idea, if many open tabs ever slow the API.
- The column dialog ignoring a WIP-limit clear made before the board refetched the previous save (D9): an idea.
- Sharding Playwright across machines, test timing reports, retries.

## Affected software items
| Item | Safety class | How it is affected |
|---|---|---|
| Backend API (`services/projects.py`) | A | Project creation takes an advisory lock (D5). |
| Developer tooling (`backend/tests/conftest.py`, `backend/pyproject.toml`, `Makefile`, `e2e/` config, setup, helpers and three specs) | A | Parallel runs. |
| Build and CI (`.github/workflows/ci.yml`) | A | Unchanged file; its `pytest` step now runs 2 workers through `addopts`. |

## Regulatory impact screen
| Question | Answer | Notes |
|---|---|---|
| Can this change affect patient safety or a clinical output? (ISO 14971) | no | Not a medical device. |
| Does it change how personal or health data is collected, stored, shared or deleted? (GDPR) | no | |
| Does it touch authentication, authorization, secrets, network exposure or logging? (ISO 27001) | no | |
| Does it create, change or delete a GxP record or its audit trail? (ALCOA+) | no | |
| Does it add or update third-party software (SOUP)? (IEC 62304) | yes | `pytest-xdist` (test-only dev dependency, ADR-0013). |
| Does it change user-facing behavior, labeling or instructions for use? | no | Developer workflow only; docs updated. |

## Safety impact
None.
