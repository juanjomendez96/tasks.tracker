# Risk analysis: TT-015

_Status: draft for gate G2. Class A screen._

### RISK-TT-015-01: A list does not match its filters
- **Category:** data integrity (GxP screen)
- **Hazard / threat:** A filter change is silently undone, so the list or KPI shown does not match the filters the person chose.
- **Sequence of events:** Two quick changes; the second one writes back the stale value of the first.
- **Harm:** A misleading list (for example an empty roadmap, or a KPI for the wrong board). No data changes.
- **Severity:** minor  **Probability:** low  **Risk before mitigation:** acceptable
- **Control:** REQ-TT-015-01
- **Residual risk:** acceptable.

## Privacy screen (GDPR)
- **Personal data processed:** none.
- **Lawful basis / special-category condition:** N/A
- **DPIA needed or updated:** no.
