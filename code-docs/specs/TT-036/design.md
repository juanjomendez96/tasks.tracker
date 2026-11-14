---
title: "Design: TT-036"
summary: "Status: G3 approved (relayed, 2026-11-06), amended for D1 (c) \"404 for all Analytics\" and D2 (remove scope). No ADR: the access rule stays inside the analytics services; permissions.authorize is unchanged."
type: "spec"
status: "done"
tags: ["spec", "tt-036"]
aliases: ["TT-036"]
related: []
updated: 2026-11-06
---

# Design: TT-036

_Status: G3 approved (relayed, 2026-11-06), amended for D1 (c) "404 for all Analytics" and D2 (remove
`scope`). No ADR: the access rule stays inside the analytics services; `permissions.authorize` is
unchanged._

## Approach
- **`services/analytics.py`:** a helper
  ```python
  async def admin_or_404(db, principal, project_id, ref) -> None:
      """Analytics exists only for project admins: anyone else gets the outsider's 404 (TT-036)."""
      try:
          await permissions.authorize(db, principal, project_id, "administer",
                                      missing=f"project {ref!r} not found")
      except Forbidden as exc:
          raise NotFound(f"project {ref!r} not found") from exc
  ```
  `_context` calls it instead of `authorize`, and loses its `admin` keyword (no caller left).
- **`services/people.py`:** `_access` becomes `get_project` → `analytics.admin_or_404` → the
  `people_metrics` check (404); it returns the project. `_setup` calls `analytics._context(...)` with the
  check (it runs twice, cheaply; the build may fold `_access` into `_context` if shorter). The
  `everyone` flag, the `{principal.user_id}` branch and the `Forbidden` in `items_for` go. Docstring:
  "project admins only (TT-036, reverses TT-024's own-row view)".
- **`services/reports.py`:** `_admin_project` calls `analytics.admin_or_404`; docstring "404 for anyone
  who is not a project admin". `make_run` still catches `Forbidden` and `NotFound` (a run whose creator
  lost admin fails the same way).
- **`schemas.PeopleOut`:** drop `scope` (D2); `frontend/src/lib/types.ts` likewise.
- **MCP docstrings:** `get_people` "Project admins only. Not available when the project turned people
  metrics off."; other analytics docstrings checked for "403" / "own row".
- **`ProjectLayout.tsx`:** `{project.my_role === "admin" && <NavLink … Analytics>}`; the TT-024 comment goes.
- **`AnalyticsPage.tsx`:** `peopleOn = admin && project?.settings.people_metrics !== false`. A non-admin
  has no tabs, so the existing "Analytics is for project admins." paragraph shows.
- **`PeopleTab.tsx`:** the note reads "Only project admins can see these numbers".
- **Tests:**
  - `test_analytics_people.py`: `test_everyone_else_sees_only_themselves` becomes the TEST-TT-036-01
    role matrix (404 everywhere); admin test without `scope` (TEST-TT-036-02).
  - `test_analytics.py`, `test_analytics_flow.py`, `test_analytics_blockers.py`, `test_forecast.py`,
    `test_export.py`, `test_reports.py`: 403 → 404, each test's docstring gains `TEST-TT-036-05`; one
    assertion that a non-admin's project settings change stays 403.
  - `test_mcp_analytics.py`: `refused_for_an_editor` matches "not found"; `get_people` as an editor
    refused (TEST-TT-036-04); `test_analytics.py`'s `get_kpis` editor case likewise.
  - `e2e/tests/analytics-people.spec.ts`: the member test becomes TEST-TT-036-03 (no link, message, API
    404), `evidence(page, "analytics-admins-only")`; `analytics.spec.ts:94` 403 → 404.

## Decisions
| Decision | Rationale | Rejected alternatives (one line each) | ADR |
|---|---|---|---|
| One `admin_or_404` helper in `analytics.py` | Analytics, people and reports share one rule; other areas keep 403. | Change `permissions.authorize`: every 403 in the app would change. A `missing_role_is_404` flag on `authorize`: widens a shared interface for one area. | |
| Remove `scope` | It would be constant. | Keep it as `"all"`: dead API surface. | |
| Rewrite TT-024's own-row test rather than delete it | The same scenario now proves the refusal. | Delete it and add a new one: loses the role matrix it already sets up. | |

## Software items and interfaces
| Item | Change | Interface / contract | Requirements |
|---|---|---|---|
| `backend/app/services/analytics.py`, `people.py`, `reports.py` | admin-only, 404 | every `/projects/{ref}/analytics/*` and report route: 404 below admin | REQ-TT-036-01, 02, 05 |
| `backend/app/schemas.py`, `frontend/src/lib/types.ts` | `PeopleOut.scope` removed | response shape | REQ-TT-036-02 |
| `backend/app/mcp_server.py` | docstrings | analytics and report tools | REQ-TT-036-04 |
| `frontend/src/features/projects/ProjectLayout.tsx`, `features/analytics/AnalyticsPage.tsx`, `PeopleTab.tsx` | link, tabs, note | | REQ-TT-036-03 |

## SOUP changes
None.
