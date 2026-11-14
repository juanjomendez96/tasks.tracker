---
title: "Verification: TT-032"
summary: "Which test verified which requirement of TT-032, with commit, date and result."
type: "spec"
status: "done"
tags: ["spec", "tt-032"]
aliases: ["TT-032"]
related: []
updated: 2026-11-04
---

# Verification: TT-032

| Test | Requirement | Command | Commit | Date | Result |
|---|---|---|---|---|---|
| TEST-TT-032-01 | REQ-TT-032-01 | `pytest` on the tt-032 stack (tests/test_permissions.py), full suite 372 passed | 1b536e0 | 2026-11-04 | pass |
| TEST-TT-032-02 | REQ-TT-032-02 | `pytest` on the tt-032 stack (tests/test_permissions.py), full suite 372 passed | 1b536e0 | 2026-11-04 | pass |
| TEST-TT-032-03 | REQ-TT-032-03 | `pytest` on the tt-032 stack (tests/test_permissions.py), full suite 372 passed | 1b536e0 | 2026-11-04 | pass |
| TEST-TT-032-04 | REQ-TT-032-04 | `pytest` on the tt-032 stack (tests/test_permissions.py), full suite 372 passed | 1b536e0 | 2026-11-04 | pass |

## Red before green
- At f8d5eac (tests on the old `app.routes` walk): `test_every_api_route_needs_a_login_unless_listed` failed with
  "116 /api operations were not checked"; `test_the_login_check_reports_an_open_route` failed with `set()` against
  the two expected routes. Both for the stated reason: the walk saw no `/api` route.
- At 1b536e0 (walk with `iter_route_contexts`): both pass; 116 operations checked, none open.
- Temporary, reverted, never committed: a stale public entry `("POST", "/api/auth/gone")` failed the test with
  "public entries for routes that are not served"; a route `GET /api/auth/tt032-temporary-open` on the public
  router failed it with that route named.

## Other checks
- ruff check and ruff format --check clean (118 files); `python3 -m unittest discover -s tests` OK.
- FastAPI 0.162.0, Starlette 1.10.0 in the tt-032 image; FastAPI stays unpinned (G1 decision).
- Docs: CLAUDE.md and docs/architecture.md describe the walk and the guard. The ADR on authorization (docs/adr/0004) is left as is; it belongs to TT-007.

## Independent review
Self-review by the building agent (not independent). No production code changed: nothing under `backend/app`
differs from `origin/main`.

## Release review (G4)
- **Approved by (role):** <filled in by a human>
- **Signature / QMS record:** <reference to the signed record in the QMS; never filled in by Claude>
