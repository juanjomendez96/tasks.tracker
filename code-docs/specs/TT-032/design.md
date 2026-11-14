---
title: "Design: TT-032"
summary: "Status: G2+G3 approved (relayed, 2026-11-04). Follows D1 A, D2 a, D3 ii, D4 x as decided at G1 (scope.md); FastAPI stays unpinned."
type: "spec"
status: "done"
tags: ["spec", "tt-032"]
aliases: ["TT-032"]
related: []
updated: 2026-11-04
---

# Design: TT-032

_Status: G2+G3 approved (relayed, 2026-11-04). Follows D1 A, D2 a, D3 ii, D4 x as decided at G1 (scope.md);
FastAPI stays unpinned._

## Approach
All in `backend/tests/test_permissions.py`; no production code.
- A module-level helper `open_api_routes(app, public) -> tuple[set, list]` walks
  `fastapi.routing.iter_route_contexts(app.routes)`, keeps contexts whose `original_route` is an `APIRoute`
  and whose `path` starts with `/api`, and for each method returns the `(method, path)` it checked and the
  ones outside `public` whose effective `dependant` does not reach `current_principal` or
  `session_principal` (the existing recursive `depends_on_login`).
- `test_every_api_route_needs_a_login_unless_listed` (TEST-TT-007-48, now also TEST-TT-032-01/02/04) calls
  the helper on `app.main.app` and asserts, in order:
  1. the OpenAPI `/api` operation set (`app.openapi()["paths"]`) has at least 100 entries, and is a subset
     of the checked set (guard, REQ-TT-032-02);
  2. every public-list key is in the checked set (REQ-TT-032-04);
  3. no open routes (REQ-TT-032-01).
- `test_the_login_check_reports_an_open_route` (TEST-TT-032-03) builds a throwaway `FastAPI()` with an
  `APIRouter(prefix="/api")` that includes a router with `dependencies=[Depends(current_principal)]`
  holding `GET /api/closed`, plus `GET /api/open` with no dependency, and asserts the helper returns
  exactly `[("GET", "/api/open")]`. No database, no request.

## Decisions
| Decision | Rationale | Rejected alternatives (one line each) | ADR |
|---|---|---|---|
| D1: walk with `iter_route_contexts` | Same walk FastAPI's OpenAPI uses; gives the effective dependant; sees hidden routes. | Black-box 401 sweep: misses hidden routes, needs DB, a handler's own 401 passes. Hand walk of `_IncludedRouter`: re-implements FastAPI. Pin FastAPI: hides the problem. | |
| D2: guard = OpenAPI set ⊆ checked set, OpenAPI ≥ 100 | Tied to FastAPI's public view; catches both going empty. | Fixed count only: goes stale. Exact equality: fails on a legitimately hidden route. | |
| D3: no shared helper with TT-030 | Different needs (dependants vs. names); avoids editing an open PR's file. | `tests/routes.py` shared by both: couples two PRs for 4 lines. | |
| D4: permanent negative test on a throwaway app | Proves every run that the check reports an open route and honours include-level dependencies. | One-time red run only: says nothing about future FastAPI. | |

No ADR: test code only, no software item, interface or SOUP change.

## Software items and interfaces
| Item | Change | Interface / contract | Requirements |
|---|---|---|---|
| `backend/tests/test_permissions.py` | new walk, guard, public-list check, negative test | `open_api_routes(app, public)` (test helper) | REQ-TT-032-01, 02, 03, 04 |

## SOUP changes
N/A. Uses `fastapi.routing.iter_route_contexts` from FastAPI 0.162.0 as installed; no version change.
