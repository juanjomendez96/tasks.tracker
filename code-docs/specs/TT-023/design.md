---
title: "Design: TT-023"
summary: "Design of TT-023."
type: "spec"
status: "done"
tags: ["spec", "tt-023"]
aliases: ["TT-023"]
related: []
updated: 2026-11-03
---

# Design: TT-023

## Approach
Tables (migration `00NN_report_schedules`, next free number at build time, hand-written with downgrade):
`report_schedules` (id, project_id FK cascade, created_by FK users, name, frequency `weekly|monthly`, weekday,
day_of_month, hour, timezone, tab, filters JSONB, retention, webhook_url_encrypted bytea null, active, next_due_at,
timestamps) and `report_runs` (id, schedule_id FK cascade, due_at, made_at, status `ok|late|failed`, reason,
snapshot JSONB, files JSONB `{name: csv_text}`, webhook_status, unique `(schedule_id, due_at)`).
`services/reports.py`: CRUD with `permissions.authorize(..., "administer")`, webhook URL validation
(`urllib.parse` + `socket.getaddrinfo` + `ipaddress` checks), next-due computation with `zoneinfo`, run making
(as a `Principal` built from `created_by`, channel `api`), retention, snapshot built from the same KPI functions
as the page and CSVs from TT-022's `services/export.py`. `services/scheduler.py`: `async def tick(db, now)` claims
due schedules (`FOR UPDATE SKIP LOCKED`), makes the run, advances `next_due_at`; `run_forever()` calls `tick`
every 60 s using `clock.now()` (frozen in tests). Started as an `asyncio` task in the `main.py` lifespan and
cancelled on shutdown; disabled in tests and when `TRACKER_SCHEDULER=off`. Webhook via `httpx.AsyncClient`
(timeout 5 s, `follow_redirects=False`, re-checking the resolved address). Routes under
`/api/projects/{ref}/reports/...`. Frontend: Reports tab (schedules form + runs list), route
`/p/:slug/analytics/reports/:runId` that renders the snapshot with the tab's components in read-only mode.

```dot
digraph tt023 {
  rankdir=LR; node [shape=box];
  ui [label="Reports tab\nclass A"];
  api [label="api/reports.py\nclass A"];
  svc [label="services/reports.py\nclass A"];
  sch [label="scheduler loop\n(api lifespan)\nclass A"];
  exp [label="services/export.py\n(TT-022)\nclass A"];
  db [label="PostgreSQL\nreport_schedules\nreport_runs\nclass A", shape=cylinder];
  hook [label="webhook\n(https, outside)", style=dashed];
  ui -> api -> svc -> db;
  sch -> svc [label="tick(now)"];
  svc -> exp [label="CSV"];
  svc -> hook [label="POST summary + link"];
}
```

## Decisions
| Decision | Rationale | Rejected alternatives (one line each) | ADR |
|---|---|---|---|
| Loop in the api lifespan | D10; no new service. | Separate container, cron, APScheduler (new dependency). | ADR-0008 |
| Claim with `SKIP LOCKED` + unique due row | Safe with several processes, no extra lock service. | Advisory locks: harder to test; in-memory flag: wrong with several processes. | ADR-0008 |
| Files and snapshot in the database | Small (one tab, a few CSVs); backed up with the rest; retention deletes them. | Files on disk: a volume to back up and clean. | ADR-0008 |
| Runs as the schedule's creator | Same access rules as a person (REQ-07). | A system identity: bypasses the service checks. | |
| Encrypt the webhook URL | It often holds a secret token (Slack). | Plain text: shows up in dumps. | |

## Software items and interfaces
| Item | Change | Interface / contract | Requirements |
|---|---|---|---|
| `alembic/versions/00NN_report_schedules.py` | new tables | upgrade / downgrade | REQ-TT-023-01, 04, 06 |
| `services/reports.py` | new | CRUD, `make_run`, `validate_webhook`, `next_due` | REQ-TT-023-01 to 12 |
| `services/scheduler.py` | new | `tick(db, now)`, `run_forever()` | REQ-TT-023-03, 04, 05 |
| `main.py` | lifespan starts and cancels the loop | `TRACKER_SCHEDULER` | REQ-TT-023-03 |
| `api/reports.py` | routes | `/projects/{ref}/reports/schedules`, `/runs`, `/runs/{id}`, `/runs/{id}/files/{name}` | REQ-TT-023-01, 02, 09 |
| `features/analytics/Reports*.tsx` | Reports tab, report page | | REQ-TT-023-09, 10 |

## SOUP changes
None new; `httpx` must be a runtime dependency (check `pyproject.toml` at build time).
