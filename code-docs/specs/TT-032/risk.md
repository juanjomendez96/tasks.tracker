---
title: "Risk analysis: TT-032"
summary: "Risk of TT-032: A route ships without a login because the inventory test.; FastAPI changes its route internals again; A stale public-list entry later covers a new route."
type: "spec"
status: "done"
tags: ["spec", "tt-032"]
aliases: ["TT-032"]
related: []
updated: 2026-11-04
---

# Risk analysis: TT-032

_Status: G2 approved (relayed, 2026-11-04). Class A, but security-relevant: TEST-TT-007-48 is the only automated control
on route authentication (control of RISK-TT-007-08, "a route added without a check")._

## Security finding (top priority)
**None open.** With the corrected walk (`iter_route_contexts`, effective dependants), all 116 `/api`
operations on `main` at `fece568` (FastAPI 0.162.0) were checked on 2026-11-04: every one outside the four
listed sign-in steps depends on `current_principal` or `session_principal`. No route was fixed or changed.
Unknown: how long the test had been hollow (no lock file; see scope.md). Any route merged in that window
is covered by this check, since it ran against today's full route set.

### RISK-TT-032-01: A route ships without a login because the inventory test is hollow
- **Category:** security (ISO 27001)
- **Hazard / threat:** An `/api` route is added outside the `protected` router (or with its own router) and has no login; the test that should catch it checks 0 routes.
- **Sequence of events:** FastAPI changes how included routes are stored → `app.routes` holds no `/api` `APIRoute` → the test's loop never runs and passes → a new open route passes CI → anyone who can reach the api reads or changes data without signing in.
- **Harm:** Unauthorised read or change of project data, accounts or tokens (confidentiality and integrity).
- **Severity:** major  **Probability:** medium (the test checks nothing today)  **Risk before mitigation:** not acceptable
- **Control:** REQ-TT-032-01, REQ-TT-032-02, REQ-TT-032-03
- **Residual risk:** acceptable: the test checks every served operation, fails if it sees fewer than OpenAPI lists, and a second test proves the check reports an open route.

### RISK-TT-032-02: FastAPI changes its route internals again
- **Category:** security (ISO 27001)
- **Hazard / threat:** `iter_route_contexts` is not in FastAPI's documented API; a release may rename it, change what it yields, or stop including include-level dependencies in `dependant`.
- **Sequence of events:** A new FastAPI is picked up by an image build (no lock) → the walk yields nothing, or dependants without the router's dependencies.
- **Harm:** The test goes hollow again (as RISK-TT-032-01), or reports every protected route as open (noisy, not dangerous).
- **Severity:** major  **Probability:** low  **Risk before mitigation:** not acceptable
- **Control:** REQ-TT-032-02 (a missing or empty walk fails against OpenAPI), REQ-TT-032-03 (a dependant without include-level dependencies fails the negative test); a removed function fails at import.
- **Residual risk:** acceptable: every failure mode is a red test, none is a silent pass.

### RISK-TT-032-03: A stale public-list entry later covers a new route
- **Category:** security (ISO 27001)
- **Hazard / threat:** A sign-in route is removed but its entry stays on the public list; a later route on the same method and path is exempted without review.
- **Sequence of events:** Route removed → list not updated → new route reuses the path → test skips it.
- **Harm:** As RISK-TT-032-01, for that route.
- **Severity:** major  **Probability:** low  **Risk before mitigation:** not acceptable
- **Control:** REQ-TT-032-04
- **Residual risk:** acceptable.

## Privacy screen (GDPR)
- **Personal data processed:** none (test code only, no fixtures with personal data).
- **Lawful basis / special-category condition:** N/A
- **DPIA needed or updated:** no.
