---
title: "Design: TT-024"
summary: "Access (REQ-05 to 07) is decided in people.figures(db, principal, projectref, …, person=None): 1. project visible? else 404; settings.peoplemetrics false → 404; 2. rolefor the project: admin → all rows; editor/reviewer/auditor."
type: "spec"
status: "done"
tags: ["spec", "tt-024"]
aliases: ["TT-024"]
related: []
updated: 2026-11-03
---

# Design: TT-024

## Approach
A module `services/people.py` reuses `analytics._context` (filters, columns, moves) and adds one query for
the period's `activity_log` rows of the project's tasks with `actor`, `actor_user_id`, `action`, `payload`
and `created_at`, joined to `users` for username, display name and status. It builds, per subject (user id
or `"claude"`), lists of `Item`s for each metric (REQ-01 to 03); counts are list lengths, so drill-downs
(REQ-04) reuse the same lists.

Access (REQ-05 to 07) is decided in `people.figures(db, principal, project_ref, …, person=None)`:
1. project visible? else 404; `settings.people_metrics` false → 404;
2. `role_for` the project: admin → all rows; editor/reviewer/auditor member → only `principal.user_id`, and a `person` other than self → 403; no membership (including application auditors) → 404.

Routes: `GET /api/projects/{ref}/analytics/people` → `PeopleOut` (rows in username order, Claude last,
REQ-08), and the drill KPIs on the existing `/analytics/tasks` with `person=`. The analytics router's
admin-only check moves into the services (it already lives there via `_context`); `people` does its own
check before calling a context builder that skips the admin check.

`ProjectSettings` gains `people_metrics: bool = True`; settings → General gets a switch "Show per-person
numbers (People tab)" with a short privacy note. Frontend: `features/analytics/People.tsx` (plain table, no
sorting, no colour scales), the review-column picker from TT-018, and the Analytics route lets non-admin
members in with only the People tab (REQ-09).

## Decisions
| Decision | Rationale | Rejected alternatives (one line each) | ADR |
|---|---|---|---|
| Setting in `Project.settings` JSONB | No migration; settings already live there. | A column on `projects`: migration for a flag. | |
| Claude actions in a Claude row (P2) | Matches `actor`; the person did not do them by hand. | Credit the token owner: hides what Claude does. | |
| Review = move out of the review column (P3) | Visible in the history, no new data. | Comments by reviewers: comments are not reviews. | |
| Not logging views (P5) | Analytics is read-only. | Security event per view: writes in a read path. | |

## Software items and interfaces
| Item | Change | Interface / contract | Requirements |
|---|---|---|---|
| `services/people.py` | new | `figures(...) -> PeopleOut`, person drill lists | REQ-TT-024-01 to 08, 10 |
| `services/analytics.py` | drill KPIs `person_*`, context without admin check | | REQ-TT-024-04 |
| `api/analytics.py` | route | `GET /projects/{ref}/analytics/people` | REQ-TT-024-05 to 07 |
| `schemas.py` | `PeopleOut`, `PersonRow`; `ProjectSettings.people_metrics` | | REQ-TT-024-01 to 03, 07 |
| `features/analytics/People.tsx`, Analytics route, Settings | People tab, member access, switch | | REQ-TT-024-07, 09 |

## SOUP changes
N/A.
