---
title: "Requirements: TT-032"
summary: "Requirements of TT-032: The login test checks every served /api operation; The test cannot go hollow; The check is proven to catch an open route and 1 more."
type: "spec"
status: "done"
tags: ["spec", "tt-032"]
aliases: ["TT-032"]
related: []
updated: 2026-11-04
---

# Requirements: TT-032

_EARS wording. Status: G2 approved (relayed, 2026-11-04). Total: 4 requirements. They refine the test of REQ-TT-007-48; the
runtime behaviour of REQ-TT-007-48 does not change._

### REQ-TT-032-01: The login test checks every served /api operation
- **Statement:** The route login test shall check every `/api` operation the app serves, each against its effective dependencies (including those of the routers it is included in), and shall fail naming each operation outside the public list that depends on neither `current_principal` nor `session_principal`.
- **Type:** security
- **Source:** scope.md problem report; RISK-TT-032-01
- **Acceptance criteria:**
  - On today's `main` the test checks 116 operations and passes.
  - A route protected only by an include-level `Depends(current_principal)` counts as protected.

### REQ-TT-032-02: The test cannot go hollow
- **Statement:** IF the operations the route login test checked do not include every `/api` operation in `app.openapi()`, or `app.openapi()` lists fewer than 100 `/api` operations, THEN the test shall fail and name the operations it missed.
- **Type:** security
- **Source:** RISK-TT-032-01, RISK-TT-032-02; scope.md D2
- **Acceptance criteria:**
  - With the old loop (`app.routes` filtered to `APIRoute`), the guard fails, reporting 116 missed operations.

### REQ-TT-032-03: The check is proven to catch an open route
- **Statement:** WHEN the login check runs on an app that serves an `/api` route without a login next to one protected by an include-level dependency, it shall report exactly the route without a login.
- **Type:** security
- **Source:** RISK-TT-032-01; scope.md D4
- **Acceptance criteria:**
  - A test builds a throwaway FastAPI app with both routes and asserts the check returns only the open one.

### REQ-TT-032-04: No stale exception on the public list
- **Statement:** IF an entry on the route login test's public list is not a served `/api` operation, THEN the test shall fail and name the entry.
- **Type:** security
- **Source:** RISK-TT-032-03
- **Acceptance criteria:**
  - Adding `("POST", "/api/auth/gone")` to the public list makes the test fail with that entry named.
