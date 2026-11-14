---
title: "Design: TT-045"
summary: "Status: approved at G3 (Class A: one approval with G2). No ADR, no SOUP."
type: "spec"
status: "done"
tags: ["spec", "tt-045"]
aliases: ["TT-045"]
related: []
updated: 2026-11-07
---

# Design: TT-045

_Status: approved at G3 (Class A: one approval with G2). No ADR, no SOUP._

## Approach
- **`services/events.subscribe`** yields `list[dict]`: `await queue.get()` for the first event, then
  `get_nowait()` until the queue is empty. Publishing, the queue size (100) and drop-oldest are unchanged.
- **`services/permissions.visible_projects(db, principal, project_ids) -> set[int]`**: the ids the person
  can see right now, via `who_can_see` (an enabled account and a role; three queries for any number of
  projects). `can_see(db, principal, project_id)` becomes `project_id in visible_projects(...)`, so one
  rule decides.
- **`api/events._stream`**: for each batch, the distinct project ids; if there are any, one
  `SessionLocal()` and one `visible_projects`; then yield every event whose `project_id` is None or
  visible, in order (one SSE frame per event, as now).
- **Tests** (`backend/tests/test_permissions.py`, next to TEST-TT-007-40): count statements with a
  SQLAlchemy `before_cursor_execute` listener while a member's stream takes 50 events on one project
  (TEST-TT-045-01); a batch mixing the member's project, another project and a no-project event, then
  the same after removing the membership (TEST-TT-045-02).

## Decisions
| Decision | Rationale | Rejected alternatives (one line each) | ADR |
|---|---|---|---|
| Batch = what is queued when the stream wakes | No timers, no added latency; bursts batch themselves. | Wait a fixed window (e.g. 100 ms) to gather more: adds latency to every single event. | |
| Reuse `who_can_see` | Already the many-pairs form of the rule (TT-041); one rule for streams and assignees. | A new query per project: still N queries for N projects. Cache the role per stream: would miss a revoked member. | |
| `subscribe` yields lists | One subscriber in the app; the change is local. | A second `subscribe_batches`: two ways to do one thing. | |

## Software items and interfaces
| Item | Change | Interface / contract | Requirements |
|---|---|---|---|
| `backend/app/services/events.py` | `subscribe` yields batches | internal | REQ-TT-045-01 |
| `backend/app/services/permissions.py` | `visible_projects`; `can_see` uses it | internal | REQ-TT-045-01, 02 |
| `backend/app/api/events.py` | one check per batch | `GET /api/events` unchanged | REQ-TT-045-01, 02 |

## SOUP changes
None.
