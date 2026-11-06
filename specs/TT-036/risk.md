# Risk analysis: TT-036

_Status: draft for gate G2. Class A screen._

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

## Privacy screen (GDPR)
- **Personal data processed:** per-person activity counts (already processed); this change reduces who can read them.
- **Lawful basis / special-category condition:** unchanged; no special-category data.
- **DPIA needed or updated:** no (less disclosure).
