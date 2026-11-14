---
title: "ADR-0008: Run scheduled reports inside the api"
summary: "We will run a background asyncio task, started and cancelled in the FastAPI lifespan, that calls scheduler.tick(db, clock.now()) every 60 seconds. Due work is stored in the database: each schedule has a nextdueat, and each run."
type: "adr"
status: "Accepted"
tags: ["adr", "decision"]
aliases: ["ADR-0008", "TT-023"]
related: []
updated: 2026-11-03
---

# ADR-0008: Run scheduled reports inside the api

- **Status:** Accepted
- **Date:** 2026-11-03
- **Change:** TT-023
- **Requirements:** REQ-TT-023-03, REQ-TT-023-04, REQ-TT-023-05, REQ-TT-023-06, REQ-TT-023-08
- **Risks:** RISK-TT-023-02, RISK-TT-023-03, RISK-TT-023-05
- **Software items:** Backend API and services (new: scheduler loop), database (PostgreSQL 17, Alembic), class A (Tasks Tracker is not a medical device; see `docs/samd/config.md`)
- **Supersedes:** N/A

_Save as `docs/adr/<NNNN>-<slug>.md`. Once Accepted, never edit this file except to set the status to
`Superseded by ADR-NNNN` or `Deprecated`; record a changed decision in a new ADR._

## Context
TT-023 adds Analytics reports made on a schedule. Until now the app only did work in answer to a request.
Something has to wake up at the due times, make the report, keep it and optionally call a webhook. The app runs
as one api container in Docker; in production more than one api process could run. The maintainer chose (TT-016
D10) to keep the scheduler inside the api rather than add a service.

## Decision
We will run a background `asyncio` task, started and cancelled in the FastAPI lifespan, that calls
`scheduler.tick(db, clock.now())` every 60 seconds. Due work is stored in the database: each schedule has a
`next_due_at`, and each run is a row with a unique `(schedule_id, due_at)`. A tick claims due schedules with
`SELECT … FOR UPDATE SKIP LOCKED`, so several processes never make the same run. After downtime only the latest
missed run is made, marked late. Runs keep their CSV files and a JSON snapshot in the database, and retention per
schedule deletes the oldest. The loop can be switched off with `TRACKER_SCHEDULER=off` (tests use the frozen
clock and call `tick` directly).

## Alternatives considered
- **A separate scheduler container**: clearer separation, but one more service to run and configure for a
  personal tool.
- **cron calling an endpoint**: needs a token for cron and a host cron setup outside Docker.
- **APScheduler**: a new dependency (SOUP) for what is a 60-second loop plus a database claim.
- **Files on disk**: one more volume to back up and clean; reports are small.

## Consequences
- Easier: no new service or dependency; reports are backed up with the database; behaviour is testable with the
  frozen clock.
- Harder: the api now does work without a request; the loop must never block requests (timeouts, cancellation)
  and must stop within the 2-second graceful shutdown. Report storage grows with retention × schedules.
- Follow-up: if reports grow large, move files to object storage in a new ADR.
