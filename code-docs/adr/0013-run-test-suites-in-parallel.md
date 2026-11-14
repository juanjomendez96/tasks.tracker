---
title: "ADR-0013: Run the test suites in parallel"
summary: "We will run the backend tests with pytest-xdist (a new dev-only dependency), on -n auto workers capped at 4 through addopts, each worker with its own database trackertestgw<N> built from the models. We will run the Playwright."
type: "adr"
status: "Accepted"
tags: ["adr", "decision"]
aliases: ["ADR-0013", "TT-039"]
related: []
updated: 2026-11-07
---

# ADR-0013: Run the test suites in parallel

- **Status:** Accepted
- **Date:** 2026-11-07
- **Change:** TT-039
- **Requirements:** REQ-TT-039-01, REQ-TT-039-02, REQ-TT-039-03
- **Risks:** RISK-TT-039-01, RISK-TT-039-02, RISK-TT-039-03
- **Software items:** developer tooling (`backend/tests/conftest.py`, `backend/pyproject.toml`, `Makefile`, `e2e/playwright.config.ts`), build and CI (`ci.yml`, unchanged file), class A (Tasks Tracker is not a medical device; see `docs/samd/config.md`)
- **Supersedes:** N/A

_Save as `docs/adr/<NNNN>-<slug>.md`. Once Accepted, never edit this file except to set the status to
`Superseded by ADR-NNNN` or `Deprecated`; record a changed decision in a new ADR._

## Context
Since ADR-0011 the browser suite runs on the developer's machine before every push (about 4.7 minutes,
one test at a time), and `make check` runs it again at G4. The backend suite also runs one test at a
time against one `tracker_test` database that it empties after every test, so it cannot simply run on
several processes.

## Decision
We will run the backend tests with `pytest-xdist` (a new dev-only dependency), on `-n auto` workers
capped at 4 through `addopts`, each worker with its own database `tracker_test_gw<N>` built from the
models. We will run the Playwright spec files in parallel on 4 workers (`E2E_WORKERS` overrides it),
keeping the tests of one file in order in one worker, each worker signed in as its own run account.
Tests that time the app or seed hundreds of tasks are tagged `@alone` and run after the others on one
worker. Shared state found by running in parallel is fixed at its cause.

## Alternatives considered
- Playwright `fullyParallel: true`: every file would have to be made order-independent; the slowest file bounds the run anyway.
- A Postgres schema per backend worker: a `search_path` per engine for no gain over a database per worker.
- Worker counts in the Makefile and `ci.yml` instead of `addopts`: two places to keep in step.
- One run account shared by every worker: each page then receives every other file's live events.
- Speed-budget tests among the others: the API is one process, and their budgets then measure the
  other workers' load.

## Consequences
- A push and `make check` wait much less; see `specs/TT-039/verification.md` for the numbers.
- CI's backend job runs 2 workers on the 2-vCPU runner with no workflow change and no new job.
- A failing backend test prints from a worker (`[gw1]`); `PYTEST_ADDOPTS="-n 0" make test` runs serially to debug.
- New SOUP: `pytest-xdist` (a dev dependency: installed in the api image with the other test tools, never imported by the app).
- A new browser test file must not depend on another file running before or after it, and must make
  its own accounts and projects (as `seedProject` and `createPerson` do). A new test with a speed
  budget or bulk seeding is tagged `@alone`.
- If a parallel test fails, the `@alone` tests do not run in that run.
