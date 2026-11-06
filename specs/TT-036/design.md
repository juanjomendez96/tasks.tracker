# Design: TT-036

_Status: draft for gate G3 (Class A: one approval with G2). Assumes D1 (a) and D2 (a). No ADR: the
access rule moves back to the one Analytics already uses._

## Approach
- **`services/people.py`:**
  - `_access` becomes: `project = await projects.get_project(...)`; then
    `await permissions.authorize(db, principal, project.id, "administer", missing=f"project {project_ref!r} not found")`
    (403 to members below admin, 404 to non-members, exactly as `analytics._context`); then the
    `people_metrics` check (404). It returns the project only.
  - `_setup` calls `analytics._context(db, principal, project.id, filters)` (the default `admin=True`;
    the check runs twice, cheaply, or `_access` is folded into `_context`: the build picks the shorter
    one with the tests green). The `everyone` flag, the `{principal.user_id}` branch and the
    `Forbidden("you can see only your own numbers")` in `items_for` are removed.
  - Module docstring: "project admins only (TT-036, reverses TT-024's own-row view)".
- **`services/analytics.py`:** remove the `admin` keyword of `_context` (no caller left).
- **`schemas.PeopleOut`:** drop `scope` (D2); `frontend/src/lib/types.ts` likewise.
- **`mcp_server.get_people` docstring:** "Project admins only. Not available when the project turned
  people metrics off." The tool stays thin; `ToolError` comes from the service's `Forbidden`/`NotFound`.
- **`ProjectLayout.tsx`:** `{project.my_role === "admin" && <NavLink … Analytics>}`; the TT-024 comment goes.
- **`AnalyticsPage.tsx`:** `peopleOn = admin && project?.settings.people_metrics !== false`; the
  `PEOPLE` comment says admin-only. A non-admin has no tabs, so the existing
  "Analytics is for project admins." paragraph shows.
- **`PeopleTab.tsx`:** the note reads "Only project admins can see these numbers".
- **Tests:**
  - `backend/tests/test_analytics_people.py`: `test_everyone_else_sees_only_themselves` becomes
    `test_tt036_non_admins_get_nothing` (TEST-TT-036-01): editor, reviewer, auditor get 403 on People
    and on `person_done` (self, admin, claude); app auditor and outsider 404; an application admin who is
    only an editor 403. `scope` assertions removed from the admin test (TEST-TT-036-02 reuses
    TT-024-05/07/08 with the new id added to the docstring of the admin test).
  - `test_analytics.py` MCP block: `get_people` as an editor raises `ToolError` (TEST-TT-036-04).
  - `e2e/tests/analytics-people.spec.ts`: the member test becomes "a member who is not an admin sees no
    Analytics" (TEST-TT-036-03): no link with `people_metrics` on, direct URL shows the message, API
    403 on People; `evidence(page, "analytics-admins-only")`. The "turning off" test keeps its admin part
    and drops the editor part it no longer distinguishes.

## Decisions
| Decision | Rationale | Rejected alternatives (one line each) | ADR |
|---|---|---|---|
| Reuse `permissions.authorize(..., "administer")` | One rule for all of Analytics; access decided in the service. | A People-specific role lookup returning 404: a second rule next to `_context` (D1 (b)). | |
| Remove `scope` | It would be constant. | Keep it as `"all"`: dead API surface. | |
| Rewrite TT-024's own-row test rather than delete it | The same scenario now proves the refusal. | Delete it and add a new one: loses the role matrix it already sets up. | |

## Software items and interfaces
| Item | Change | Interface / contract | Requirements |
|---|---|---|---|
| `backend/app/services/people.py`, `analytics.py` | admin-only check | `GET /projects/{ref}/analytics/people`, people drill kinds: 403/404 for non-admins | REQ-TT-036-01, 02 |
| `backend/app/schemas.py`, `frontend/src/lib/types.ts` | `PeopleOut.scope` removed | response shape | REQ-TT-036-02 |
| `backend/app/mcp_server.py` | docstring | `get_people` | REQ-TT-036-04 |
| `frontend/src/features/projects/ProjectLayout.tsx`, `features/analytics/AnalyticsPage.tsx`, `PeopleTab.tsx` | link, tabs, note | | REQ-TT-036-03 |

## SOUP changes
None.
