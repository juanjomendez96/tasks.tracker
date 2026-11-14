---
title: "Scope: TT-032 The route login test checks no route"
summary: "Change type: bug fix (IEC 62304 problem resolution; released as fix:, patch). Ticket: TT-032. Status: G1 approved (relayed, 2026-11-04)."
type: "spec"
status: "done"
tags: ["spec", "tt-032"]
aliases: ["TT-032"]
related: []
updated: 2026-11-04
---

# Scope: TT-032 The route login test checks no route

_Change type: bug fix (IEC 62304 problem resolution; released as `fix:`, patch). Ticket: TT-032. Status: G1 approved (relayed, 2026-11-04)._

## Goal
`test_every_api_route_needs_a_login_unless_listed` (TEST-TT-007-48, REQ-TT-007-48) is the only control
that stops an `/api` route from shipping without a login. It must check every real `/api` route again,
and it must fail by itself if it ever stops seeing them.

## Problem report
- **Observed (2026-11-04, FastAPI 0.162.0, Starlette 1.10.0, the latest at image build):** the test walks
  `app.routes` for `fastapi.routing.APIRoute` entries under `/api`. The app's top-level `app.routes` has 7
  entries: four docs routes (`/openapi.json`, `/docs`, `/docs/oauth2-redirect`, `/redoc`), `APIRoute /health`,
  one `fastapi.routing._IncludedRouter` (the whole `/api` tree) and the MCP `Mount /`. None is an `/api`
  `APIRoute`, so the loop finds 0 routes and the test passes without checking anything.
  `app.openapi()` lists 86 `/api` paths with 116 operations.
- **Cause:** current FastAPI no longer copies a router's routes into the parent on `include_router`; it
  keeps a lazy `_IncludedRouter` node and builds each route's effective context (prefix, tags, and the
  dependencies of the routers it was included in) when asked. `backend/pyproject.toml` has
  `fastapi>=0.115` and no lock file, so every image build takes the newest FastAPI; the date the test went
  hollow is unknown.
- **Expected:** the test checks each of the 116 operations and fails on any route outside the public list
  that does not depend on `current_principal` or `session_principal`.
- **Reproduce:** in the api image, `from app.main import app; [r for r in app.routes if isinstance(r, APIRoute) and r.path.startswith("/api")]` is empty.

## Findings from the investigation (no code changed)
- `fastapi.routing.iter_route_contexts(app.routes)` (the walk `app.openapi()` itself uses) yields one context
  per route, with `original_route`, `path`, `methods`, `include_in_schema` and the **effective** `dependant`,
  which includes the `Depends(current_principal)` of the `protected` router in `app/api/__init__.py`.
- With that walk and the test's existing `depends_on_login`: 116 `/api` operations seen, exactly the
  OpenAPI set (no hidden route, none missing); **no real route lacks a login** (the four listed sign-in
  steps aside). See risk.md, "Security finding".
- A temporary `GET /api/tt032-probe-open` without a login, added in a throwaway script (not in the
  repository), was reported by the walk as open. The old loop still found 0 routes.
- Other tests audited for the same "loop over an inventory that can be empty" problem:
  `test_permissions.py` service-function inventory (`inspect.getmembers`, modules listed by hand: not
  affected), `test_accounts.py::test_users_have_no_email` (OpenAPI schemas: not empty, not affected),
  `test_roadmap.py::test_routers_and_tools_hold_no_roadmap_query` (named files: not affected),
  `test_mcp.py::test_tools_registered` (asserts names present: not affected), and TT-030's
  `test_mcp_coverage.py` on `origin/fix/tt-030-mcp-coverage` (OpenAPI, with a `> 100` guard: not affected).
  Only TEST-TT-007-48 iterates `app.routes`.

## Decisions for G1
_Maintainer decisions (relayed, 2026-11-04): D1 A (`iter_route_contexts`); D2 a (OpenAPI set ⊆ checked set, at least 100); D3 ii (no shared helper); D4 x (a permanent negative test). FastAPI is not pinned in this change._

| # | Question | Options | Recommendation |
|---|---|---|---|
| D1 | How to enumerate routes | **A** `fastapi.routing.iter_route_contexts(app.routes)`: the same walk OpenAPI uses, gives each route's effective dependant, includes routes hidden from the schema; not in FastAPI's documented API, so it could change again. **B** Black-box: for each OpenAPI `/api` operation send an anonymous request (dummy path values) and expect 401; public API only, but misses `include_in_schema=False` routes, needs the database and ~116 requests, and a 401 raised by the handler itself would also pass. **C** Walk `app.api.router` and the `_IncludedRouter.original_router` tree by hand, combining include dependencies ourselves: re-implements FastAPI, most fragile. **D** Pin an older FastAPI: hides the problem. | **A**, with the guard of D2 so a future change in FastAPI makes the test fail loudly instead of passing hollow. |
| D2 | What the guard checks | **a** The set of `(method, path)` the walk checked contains every OpenAPI `/api` operation, and OpenAPI lists at least 100 of them (same floor as TT-030). **b** Only a fixed minimum count. **c** Exact equality with OpenAPI (would fail on a legitimately hidden route). | **a**: tied to FastAPI's own public view, so it cannot drift; the floor catches both inventories going empty together. |
| D3 | One shared helper for this test and TT-030's coverage test | **i** A small `backend/tests/routes.py` with `api_operations()` (the OpenAPI `/api` set) used by both tests, added after PR #31 is on `main`. **ii** Keep them separate: this test computes the OpenAPI set in its own 4 lines; TT-030 keeps `api_routes()`. | **ii** (KISS): the two tests need different things (dependants vs. a set of names); sharing means editing TT-030's file from this branch and coupling two open PRs for 4 lines. Revisit when a third user appears. |
| D4 | How to keep proving the test can fail | **x** A permanent second test that runs the same check on a throwaway FastAPI app (an included router with an open route and one protected by an include-level dependency) and expects exactly the open one reported. **y** Only a one-time red run recorded in verification.md. | **x**: a one-time run proves nothing about next year's FastAPI; the second test does, at the cost of ~15 lines. |

## In scope
- Rewrite the walk in `test_every_api_route_needs_a_login_unless_listed` (D1), add the guard (D2).
- A negative test showing the check reports an open route (D4).
- Every entry on the public list must be a served route, so a stale exception cannot silently cover a
  new route on the same path later.
- Docs: the CLAUDE.md line "a test lists the routes" and specs/TT-007 references stay true; README untouched.

## Out of scope
- Fixing any route (none was found open; had one been, it would be a separate, top-priority ticket).
- A lock file or an upper bound for FastAPI in `pyproject.toml` (follow-up idea: unpinned dependencies
  change behaviour under the tests without a commit).
- A black-box 401 sweep of every route (D1 option B) as an extra test.
- Changing TT-030's `test_mcp_coverage.py` (D3).
- Auditing tests outside the backend for inventory loops beyond those listed above.

## Affected software items
| Item | Safety class | How it is affected |
|---|---|---|
| Backend API (`backend/tests/test_permissions.py` only) | A | Test code only; no production code changes. |
| MCP server, Frontend, Database | A | None. |

## Regulatory impact screen
| Question | Answer | Notes |
|---|---|---|
| Can this change affect patient safety or a clinical output? (ISO 14971) | no | Not a medical device. |
| Does it change how personal or health data is collected, stored, shared or deleted? (GDPR) | no | |
| Does it touch authentication, authorization, secrets, network exposure or logging? (ISO 27001) | yes | It restores the only automated control on route authentication (RISK-TT-007-08). No runtime change. |
| Does it create, change or delete a GxP record or its audit trail? (ALCOA+) | no | |
| Does it add or update third-party software (SOUP)? (IEC 62304) | no | Uses FastAPI's `iter_route_contexts` from the version already installed. |
| Does it change user-facing behavior, labeling or instructions for use? | no | |

## Safety impact
No patient harm is possible (not a medical device). Security impact: while the test was hollow, a route
added without a login would have reached `main` unnoticed. The investigation found none on today's
`main` (116 operations checked), so no exposure is known; analysed in risk.md.
