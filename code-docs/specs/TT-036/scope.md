---
title: "Scope: TT-036 Analytics is for project admins only, People included"
summary: "Change type: bug fix (released as fix:, patch). Ticket: TT-036. Status: G1 approved (relayed, 2026-11-06) with D1 changed to (c) \"404 for all Analytics\"; amended below. Shares one branch (fix/tt-033-036-copy-ports-ci-analytics)."
type: "spec"
status: "done"
tags: ["spec", "tt-036"]
aliases: ["TT-036"]
related: []
updated: 2026-11-06
---

# Scope: TT-036 Analytics is for project admins only, People included

_Change type: bug fix (released as `fix:`, patch). Ticket: TT-036. Status: G1 approved (relayed,
2026-11-06) with D1 changed to (c) "404 for all Analytics"; amended below._
_Shares one branch (`fix/tt-033-036-copy-ports-ci-analytics`) and one PR with TT-033, TT-034 and TT-035, at the
maintainer's request, to save GitHub Actions minutes. Built second, after TT-034._

## Goal
Only project admins see a project's Analytics, in the UI and from the server, People tab included. This
reverses TT-024's "every member sees their own People row" (maintainer's decision, 2026-11-06: "Admins
only, fully"). For anyone else, Analytics does not exist: every analytics endpoint and MCP tool answers
404, as it already does for outsiders.

## Problem report
- **Observed:** a project editor sees the Analytics link in the project header and, on the page, the
  People tab with their own row. `ProjectLayout.tsx:93` shows the link to any member while
  `settings.people_metrics` is on; `AnalyticsPage.tsx:129-131` gives non-admins the People tab;
  `services/people.py` (`_access`, `items_for`) lets any member read their own row and drill-down. The
  other analytics reads answer 403 to members below admin, which tells them the page exists.
- **Expected:** editors, reviewers and auditors see no Analytics link; opening `/p/<slug>/analytics`
  shows "Analytics is for project admins."; every analytics read and report route answers 404 to them,
  People and own row included. Admins keep every tab.
- **How to reproduce:** as an admin, add a user to a project as editor; sign in as that user and open
  the project: the Analytics link is in the header and People shows their row.

## Decisions
| # | Question | Decision (maintainer, relayed 2026-11-06) |
|---|---|---|
| D1 | Status code for a non-admin member | **(c) 404 for all of Analytics.** A project member below admin, and an application admin who is only an editor of the project, get 404 on every analytics endpoint: KPIs, drill, flow, blockers, forecasts, the CSV export, People and the person drill-downs, and the report schedules and runs (TT-023, same admin check). Outsiders keep 404. Done inside the analytics, people and reports services only (a small helper that turns the role refusal into `NotFound`); `permissions.authorize` is unchanged, so other areas keep their 403s. MCP follows. The TT-009 to TT-023 tests that assert 403 change to 404. |
| D2 | `PeopleOut.scope` | **(a) removed**, as proposed. |
| D3 | Application auditors who are project members | Follow D1: 404. |

Earlier proposal (draft at 19:25Z): D1 (a), 403 to members. Replaced by the decision above.

## In scope
- `services/analytics.py`: one helper, `admin_project_or_404` (name final at build), used by
  `_context`; it calls `permissions.authorize(..., "administer")` and turns its `Forbidden` into
  `NotFound(missing)`.
- `services/people.py`: People reads go through the same check; the own-row branch and
  `Forbidden("you can see only your own numbers")` go; `people_metrics` off still answers 404.
  `_context(admin=False)` loses its only caller, so the parameter goes.
- `services/reports.py` `_admin_project`: the same helper (404 instead of 403).
- Export (`services/export.py`) and forecasts already go through `analytics._context` / `drill`.
- `schemas.PeopleOut.scope` and `lib/types.ts` (D2).
- `ProjectLayout.tsx`: the Analytics link only for `my_role === "admin"`.
- `AnalyticsPage.tsx`: no People tab for non-admins (the existing "Analytics is for project admins." text
  shows). `PeopleTab.tsx`'s note becomes "Only project admins can see these numbers".
- MCP docstrings of `get_people` (and any analytics tool docstring that mentions 403 or own rows).
- Tests: backend 403 → 404 in `test_analytics.py`, `test_analytics_flow.py`, `test_analytics_blockers.py`,
  `test_forecast.py`, `test_export.py`, `test_reports.py`, `test_analytics_people.py`,
  `test_mcp_analytics.py`; Playwright `analytics-people.spec.ts`, `analytics.spec.ts`.
- Docs in the build phase: CLAUDE.md Analytics/People paragraph, `docs/mcp-tools.md` (`get_people` rows
  and any analytics row that says 403 or own row), README if it mentions own-row access.

## Out of scope
- `permissions.authorize` and every non-analytics 403 (roadmap, milestones, settings, members, ...).
- The People rules against rankings, sorting and colour scales (unchanged).
- Removing the `people_metrics` setting (it still turns People off for admins).
- Who may change project settings (admins, unchanged; a non-admin's settings change stays 403).
- How a scheduled report run behaves when its creator stops being admin (it pauses, unchanged).

## Affected software items
| Item | Safety class | How it is affected |
|---|---|---|
| Backend (`services/analytics.py`, `people.py`, `reports.py`, `schemas.py`, `mcp_server.py` docstrings) | A | Access rule narrowed; 403 becomes 404 for analytics. |
| Frontend (`ProjectLayout.tsx`, `AnalyticsPage.tsx`, `PeopleTab.tsx`, `lib/types.ts`) | A | Link and tab hidden for non-admins. |
| Database | A | None (no migration). |

## Regulatory impact screen
| Question | Answer | Notes |
|---|---|---|
| Can this change affect patient safety or a clinical output? (ISO 14971) | no | Not a medical device. |
| Does it change how personal or health data is collected, stored, shared or deleted? (GDPR) | yes | Narrows who reads per-person figures: members no longer see their own; admins unchanged. Less disclosure. |
| Does it touch authentication, authorization, secrets, network exposure or logging? (ISO 27001) | yes | Authorization of analytics reads (RISK-TT-036-01, 04). |
| Does it create, change or delete a GxP record or its audit trail? (ALCOA+) | no | |
| Does it add or update third-party software (SOUP)? (IEC 62304) | no | |
| Does it change user-facing behavior, labeling or instructions for use? | yes | Non-admins lose the Analytics link; docs updated. |

## Safety impact
None.
