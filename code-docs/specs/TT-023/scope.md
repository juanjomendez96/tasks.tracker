---
title: "Scope: TT-023 Analytics (g): Scheduled reports"
summary: "Change type: feature (released as fix:, patch). Ticket: TT-023, slice g of TT-016. Milestone v1.0.0. Status: draft for gate G1."
type: "spec"
status: "done"
tags: ["spec", "tt-023"]
aliases: ["TT-023"]
related: []
updated: 2026-11-03
---

# Scope: TT-023 Analytics (g): Scheduled reports

_Change type: feature (released as `fix:`, patch). Ticket: TT-023, slice g of TT-016. Milestone v1.0.0. Status: draft for gate G1._

## Goal
A project admin schedules a weekly or monthly Analytics report. The app makes it on time, keeps it in a Reports
list on the Analytics page (CSV files plus a printable snapshot of the numbers), and can tell another tool
through a webhook that a new report is ready.

## Problem report
N/A (feature).

## Decisions
| # | Question | Decision |
|---|---|---|
| D6 (TT-016) | PDF | **Decided:** browser print to PDF only. A run stores a JSON snapshot that opens as a printable page; no PDF file on the server. |
| D7 (TT-016) | Delivery | **Decided:** (a) in-app Reports list, with (b) an optional webhook URL per schedule. No email. |
| D10 (TT-016) | Scheduler | **Decided:** a background loop inside the api container, with a test clock. |
| R1 | Several api processes | Proposed: each due run is claimed with `SELECT … FOR UPDATE SKIP LOCKED` and a unique `(schedule_id, due_at)` row, so only one process makes it. To confirm at G1. |
| R2 | Missed runs while the api was down | Proposed: on start, make **only the latest** missed run of each schedule (marked "late"), not every missed one. To confirm at G1. |
| R3 | Retention | Proposed: keep the last **12** runs per schedule (configurable per schedule, 1–52); older runs are deleted with their files. To confirm at G1. |
| R4 | Webhook targets | Proposed: `https://` only; refuse hosts that resolve to loopback, private, link-local or multicast addresses (checked at save and at send, to stop DNS rebinding); 5 s timeout, no redirects, 2 retries; the URL is stored encrypted and never logged. To confirm at G1. |
| R5 | Who receives the webhook | Proposed: the payload holds a short summary (project, tab, period, 3–5 headline numbers) and a link to the run in the app; no task titles and no per-person numbers. To confirm at G1. |

## In scope
- Schedules per project: name, frequency (weekly on a weekday / monthly on a day 1–28), hour, timezone (IANA),
  tab, filters (period, board, tag), retention, optional webhook URL, on/off.
- A runner loop in the api lifespan that wakes every minute, claims due runs and makes them.
- A run stores: when it was due and made, status (ok / late / failed with a short reason), the CSV files of the
  tab (built with TT-022's builder) and a JSON snapshot of the tab's numbers.
- **Reports** tab on the Analytics page (on top of TT-017's tabs): schedules (create, edit, pause, delete with
  confirmation) and runs (newest first; download CSV; "Open report" shows the snapshot as a printable page).
- Webhook call after a successful run (R4, R5), its result kept on the run.
- Same access as Analytics: project admins only; every schedule change and every webhook failure is a security
  event (ids only).
- A migration for the two tables (hand-written, with downgrade; `pg_dump` before running it; `alembic check` clean).

## Out of scope
- Email (D7), server-side PDF (D6), a separate scheduler container (D10), schedules across projects, reports
  of other pages than Analytics, retrying a failed run by hand (it runs again next period).

## Affected software items
| Item | Safety class | How it is affected |
|---|---|---|
| Backend API (`services/reports.py`, `services/scheduler.py`, `api/reports.py`, `main.py` lifespan) | A | New services, routes and a background loop (new software item: scheduler). |
| Database | A | Two new tables; migration with downgrade. |
| Frontend (`features/analytics`) | A | Reports tab, report page. |
| MCP server | A | None. |

## Dependencies
| Ticket | Kind | Effect |
|---|---|---|
| TT-022 Export | **Blocking** | The CSV builder (`services/export.py`). |
| TT-017 tabs | **Blocking** for the UI | The Reports tab sits in TT-017's tab bar; the snapshot covers the tabs merged at build time. |
| TT-018/019/020/024 | Soft | Their tabs become reportable as they merge (each adds its snapshot builder). |

## Regulatory impact screen
| Question | Answer | Notes |
|---|---|---|
| Can this change affect patient safety or a clinical output? (ISO 14971) | no | |
| Does it change how personal or health data is collected, stored, shared or deleted? (GDPR) | yes (low) | Stored copies of analytics (task titles in CSV); retention limits them; webhook payload carries no titles or people. |
| Does it touch authentication, authorization, secrets, network exposure or logging? (ISO 27001) | yes | Outbound HTTP to user-given URLs (SSRF), stored webhook URL (a secret), background job running without a request principal. |
| Does it create, change or delete a GxP record or its audit trail? (ALCOA+) | yes (low) | Schedule changes are security events; runs are deleted by retention. Not GxP records. |
| Does it add or update third-party software (SOUP)? (IEC 62304) | no | `httpx` is already a dependency (tests); confirm it is in the runtime dependencies at build time. |
| Does it change user-facing behavior, labeling or instructions for use? | yes | README Analytics section. |

## Safety impact
None clinical. Main risks: a webhook used to reach internal services, reports made twice or never, stored data
growing without bound, a background job acting with more rights than the schedule's owner.
