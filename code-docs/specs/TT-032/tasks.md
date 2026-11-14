---
title: "Tasks: TT-032"
summary: "The ordered build tasks of TT-032, each with its requirements and tests."
type: "spec"
status: "done"
tags: ["spec", "tt-032"]
aliases: ["TT-032"]
related: []
updated: 2026-11-04
---

# Tasks: TT-032

_Ordered; one red-green-refactor cycle and one commit each. Only what is listed here gets built. Status: G3 approved (relayed, 2026-11-04)._

| # | Task | Requirements | Tests | Status |
|---|---|---|---|---|
| 1 | Add the guard (OpenAPI set ⊆ checked set, ≥ 100) to the existing test and see it fail on the old `app.routes` loop (116 missed); then switch the walk to `iter_route_contexts` via `open_api_routes` and see it pass | REQ-TT-032-01, REQ-TT-032-02 | TEST-TT-032-01, TEST-TT-032-02 | done |
| 2 | Negative test on a throwaway app, seen failing (helper reports nothing for a stub that returns no routes, or before the helper takes an app); then passing | REQ-TT-032-03 | TEST-TT-032-03 | done |
| 3 | Public-list entries must be served: seen failing with a temporary `("POST", "/api/auth/gone")` entry, then the entry removed and the check kept | REQ-TT-032-04 | TEST-TT-032-04 | done |
| 4 | Full suite (`make test` on the tt-032 stack), ruff; TT-007 spec cross-reference row in this log; CLAUDE.md line "a test lists the routes" checked still true | all (verification) | none (trace check) | done |

## Test plan
| Test | Where | Verifies |
|---|---|---|
| TEST-TT-032-01 | `backend/tests/test_permissions.py::test_every_api_route_needs_a_login_unless_listed` | REQ-TT-032-01 |
| TEST-TT-032-02 | same test (guard assertions) | REQ-TT-032-02 |
| TEST-TT-032-03 | `backend/tests/test_permissions.py::test_the_login_check_reports_an_open_route` | REQ-TT-032-03 |
| TEST-TT-032-04 | same test as TEST-TT-032-01 (public-list assertion) | REQ-TT-032-04 |
