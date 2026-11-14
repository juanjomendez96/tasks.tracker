---
title: "Tasks: TT-023"
summary: "The ordered build tasks of TT-023, each with its requirements and tests."
type: "spec"
status: "done"
tags: ["spec", "tt-023"]
aliases: ["TT-023"]
related: []
updated: 2026-11-03
---

# Tasks: TT-023

_Ordered; one red-green-refactor cycle and one commit each. Status: built; waiting for G4. Starts after TT-022 is merged (CSV builder) and needs TT-017's tabs for the UI. Migration: `pg_dump` of the dev DB before `make migrate`._

| # | Task | Requirements | Tests | Status |
|---|---|---|---|---|
| 1 | Migration and models: `report_schedules`, `report_runs`, unique `(schedule_id, due_at)`, downgrade; `alembic check` | REQ-TT-023-01, REQ-TT-023-04 | TEST-TT-023-01, TEST-TT-023-04 | done |
| 2 | Schedule CRUD service and routes, admin-only, security events | REQ-TT-023-01, REQ-TT-023-02 | TEST-TT-023-01, TEST-TT-023-02 | done |
| 3 | Webhook URL validation (save and send), encryption, masking | REQ-TT-023-11 | TEST-TT-023-11 | done |
| 4 | `next_due` with timezones and DST; `tick` with claim; missed runs | REQ-TT-023-03, REQ-TT-023-04, REQ-TT-023-05 | TEST-TT-023-03, TEST-TT-023-04, TEST-TT-023-05 | done |
| 5 | `make_run`: snapshot + CSVs as the owner; owner lost access pauses; retention | REQ-TT-023-06, REQ-TT-023-07, REQ-TT-023-08 | TEST-TT-023-06, TEST-TT-023-07, TEST-TT-023-08 | done |
| 6 | Webhook call and payload; result on the run | REQ-TT-023-12 | TEST-TT-023-12 | done |
| 7 | Lifespan loop (start, cancel, `TRACKER_SCHEDULER=off` in tests) | REQ-TT-023-03 | TEST-TT-023-03 | done |
| 8 | Reports tab and report page | REQ-TT-023-09, REQ-TT-023-10 | TEST-TT-023-09, TEST-TT-023-10 | done |
| 9 | Docs: README, CLAUDE.md, docs/architecture.md (scheduler), `.env.example` (`TRACKER_SCHEDULER`), ADR-0008 to Accepted at G3 | all (documentation) | none (trace check) | done |

## Test plan
| Test | Kind | Verifies |
|---|---|---|
| TEST-TT-023-01 | pytest | REQ-TT-023-01 |
| TEST-TT-023-02 | pytest | REQ-TT-023-02 (every route, each role) |
| TEST-TT-023-03 | pytest | REQ-TT-023-03 (frozen clock, DST weeks) |
| TEST-TT-023-04 | pytest | REQ-TT-023-04 (two concurrent ticks, one run) |
| TEST-TT-023-05 | pytest | REQ-TT-023-05 |
| TEST-TT-023-06 | pytest | REQ-TT-023-06 (snapshot equals live numbers at that moment) |
| TEST-TT-023-07 | pytest | REQ-TT-023-07 |
| TEST-TT-023-08 | pytest | REQ-TT-023-08 |
| TEST-TT-023-09 | e2e | REQ-TT-023-09 |
| TEST-TT-023-10 | e2e | REQ-TT-023-10 (report page shows stored numbers after data changes; print media) |
| TEST-TT-023-11 | pytest | REQ-TT-023-11 (each refused address; no URL in logs or events) |
| TEST-TT-023-12 | pytest | REQ-TT-023-12 (local https test receiver via `httpx.MockTransport`; body keys) |
