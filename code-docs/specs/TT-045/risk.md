---
title: "Risk analysis: TT-045"
summary: "Risk of TT-045: Events leak to someone who lost access; Bulk writes stall the API and live updates; Events are reordered or lost by batching."
type: "spec"
status: "done"
tags: ["spec", "tt-045"]
aliases: ["TT-045"]
related: []
updated: 2026-11-07
---

# Risk analysis: TT-045

_Status: approved at G2 (see log.md). Class A screen._

### RISK-TT-045-01: Events leak to someone who lost access
- **Category:** security (confidentiality)
- **Hazard / threat:** A check cached or done once per stream would keep sending a project's events after the person was removed or disabled.
- **Sequence of events:** a member's page is open; an admin removes them; the project keeps changing.
- **Harm:** Titles and ids of a project they may no longer see.
- **Severity:** moderate  **Probability:** occasional  **Risk before mitigation:** not acceptable
- **Control:** REQ-TT-045-02 (checked per batch, at delivery; nothing kept between batches)
- **Residual risk:** acceptable: events already queued in the same batch as the removal may still be sent, as before an event checked a moment before the removal was.

### RISK-TT-045-02: Bulk writes stall the API and live updates
- **Category:** availability
- **Hazard / threat:** Thousands of permission queries in a few seconds starve the single API process.
- **Control:** REQ-TT-045-01
- **Residual risk:** acceptable.

### RISK-TT-045-03: Events are reordered or lost by batching
- **Category:** regression
- **Hazard / threat:** A batch sent out of order, or a dropped event, leaves a page showing stale data.
- **Control:** REQ-TT-045-01, REQ-TT-045-02 (publish order kept; the tests compare the whole sequence)
- **Residual risk:** acceptable.

## Privacy screen (GDPR)
- **Personal data processed:** none new (the same events, to the same people).
- **Lawful basis / special-category condition:** N/A
- **DPIA needed or updated:** no.
