---
title: "Risk analysis: TT-023"
summary: "Risk of TT-023: Webhooks used to reach internal services (SSRF); Reports made twice or not at all; Copies of project data pile up or leak through the webhook and 2 more."
type: "spec"
status: "done"
tags: ["spec", "tt-023"]
aliases: ["TT-023"]
related: []
updated: 2026-11-03
---

# Risk analysis: TT-023

_Status: draft for gate G2. Class A screen._

### RISK-TT-023-01: Webhooks used to reach internal services (SSRF)
- **Category:** security (ISO 27001)
- **Hazard / threat:** A project admin points a webhook at an address inside the host or network (the database, cloud metadata).
- **Sequence of events:** The runner calls any URL it is given, follows redirects or re-resolves to a private address.
- **Harm:** Internal services reached from the api container; data or credentials exposed.
- **Severity:** serious  **Probability:** low  **Risk before mitigation:** not acceptable
- **Control:** REQ-TT-023-11
- **Residual risk:** acceptable. https only, address checks at save and at send, no redirects, short timeout.

### RISK-TT-023-02: Reports made twice or not at all
- **Category:** data integrity (GxP screen)
- **Hazard / threat:** Two api processes make the same run, or a run is lost when the api restarts.
- **Sequence of events:** No claim on due runs; the loop keeps state only in memory.
- **Harm:** Duplicate webhooks and reports, or a missing week.
- **Severity:** minor  **Probability:** medium  **Risk before mitigation:** acceptable
- **Control:** REQ-TT-023-04, REQ-TT-023-05
- **Residual risk:** acceptable.

### RISK-TT-023-03: Copies of project data pile up or leak through the webhook
- **Category:** privacy (GDPR)
- **Hazard / threat:** Stored runs grow without end; webhook bodies carry task titles or people to another tool.
- **Sequence of events:** No retention; payload copies the CSV.
- **Harm:** More copies of personal data than needed, outside the app.
- **Severity:** moderate  **Probability:** medium  **Risk before mitigation:** not acceptable
- **Control:** REQ-TT-023-08, REQ-TT-023-12
- **Residual risk:** acceptable.

### RISK-TT-023-04: A background job with more rights than it should have
- **Category:** security (ISO 27001)
- **Hazard / threat:** The runner reads project data with a system identity, or keeps running for someone who lost access.
- **Sequence of events:** Runs compute without a principal, or as the original creator after they were demoted or disabled.
- **Harm:** Reports of a project reach someone who may no longer see it.
- **Severity:** moderate  **Probability:** low  **Risk before mitigation:** not acceptable
- **Control:** REQ-TT-023-02, REQ-TT-023-07
- **Residual risk:** acceptable.

### RISK-TT-023-05: The scheduler blocks the api or its reloads
- **Category:** data integrity (GxP screen)
- **Hazard / threat:** A long run or a hung webhook stalls requests, or keeps uvicorn from reloading in development.
- **Sequence of events:** The loop runs in the request event loop without timeouts or cancellation.
- **Harm:** Slow or stuck app.
- **Severity:** moderate  **Probability:** low  **Risk before mitigation:** acceptable
- **Control:** REQ-TT-023-11, REQ-TT-023-03
- **Residual risk:** acceptable. Webhook timeout; the loop is a cancellable task stopped in the lifespan, so `--timeout-graceful-shutdown 2` still applies.

## Privacy screen (GDPR)
- **Personal data processed:** stored CSV copies (task titles, and per-person numbers once TT-024 exists); webhook bodies hold none.
- **Lawful basis / special-category condition:** legitimate interest of the project; no health data.
- **DPIA needed or updated:** no; retention (REQ-08) limits the copies.
