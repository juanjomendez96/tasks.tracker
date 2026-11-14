---
title: "Risk analysis: TT-036"
summary: "Risk of TT-036: Per-person figures still reachable by non-admins; Admins lose People; The UI and the server disagree and 1 more."
type: "spec"
status: "done"
tags: ["spec", "tt-036"]
aliases: ["TT-036"]
related: []
updated: 2026-11-06
---

# Risk analysis: TT-036

_Status: G2 approved (relayed, 2026-11-06); RISK-TT-036-04 added for D1 (c). Class A screen._

### RISK-TT-036-01: Per-person figures still reachable by non-admins
- **Category:** security / privacy (authorization)
- **Hazard / threat:** The UI hides the tab but an endpoint (People, a `person_*` drill kind, MCP `get_people`, or a CSV export of a person list) still answers a non-admin.
- **Sequence of events:** Only the frontend changes; or one of the two people service entry points keeps the own-row branch.
- **Harm:** A member reads per-person work figures the maintainer decided are for admins only.
- **Severity:** moderate  **Probability:** medium  **Risk before mitigation:** not acceptable
- **Control:** REQ-TT-036-01 (one `authorize(..., "administer")` in the shared `_setup`, tested per role on every entry point), REQ-TT-036-04 (MCP). People has no CSV export today (`AnalyticsPage.tsx`), and `export.analytics_csv` already goes through admin-only `analytics.drill`.
- **Residual risk:** acceptable.

### RISK-TT-036-02: Admins lose People
- **Category:** functional
- **Hazard / threat:** The new check or the removed `scope` breaks the admin view or the `people_metrics` switch.
- **Harm:** Admins cannot see per-person numbers.
- **Severity:** minor  **Probability:** low  **Risk before mitigation:** acceptable
- **Control:** REQ-TT-036-02 (TT-024's admin tests kept), REQ-TT-036-03 (admin e2e)
- **Residual risk:** acceptable.

### RISK-TT-036-03: The UI and the server disagree
- **Category:** usability
- **Hazard / threat:** An editor still sees the link and gets an error page, or an admin loses the link.
- **Harm:** Confusing UI. No data exposure (the server decides).
- **Severity:** minor  **Probability:** low  **Risk before mitigation:** acceptable
- **Control:** REQ-TT-036-03
- **Residual risk:** acceptable.

### RISK-TT-036-04: The 404 rule leaks into other areas, or misses an analytics route
- **Category:** security (authorization) / usability
- **Hazard / threat:** Changing the refusal globally turns every 403 in the application into 404 (confusing errors, broken UI handling of 403 elsewhere); or one analytics or report route keeps 403 and so reveals the page to members.
- **Sequence of events:** `permissions.authorize` is edited instead of the analytics services; a route uses its own check.
- **Harm:** Wrong error codes elsewhere; a member learns that Analytics exists (no figures leak: the route still refuses).
- **Severity:** minor  **Probability:** medium  **Risk before mitigation:** acceptable
- **Control:** REQ-TT-036-05 (one helper in the analytics service, used by `_context`, people and reports; every TT-009 to TT-023 role test asserts 404; a non-analytics refusal is tested to stay 403), REQ-TT-036-04 (MCP)
- **Residual risk:** acceptable.

## Privacy screen (GDPR)
- **Personal data processed:** per-person activity counts (already processed); this change reduces who can read them.
- **Lawful basis / special-category condition:** unchanged; no special-category data.
- **DPIA needed or updated:** no (less disclosure).
