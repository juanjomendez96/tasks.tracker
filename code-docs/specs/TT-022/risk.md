---
title: "Risk analysis: TT-022"
summary: "Risk of TT-022: Project data leaves the app; Spreadsheet formula injection; The file disagrees with the page."
type: "spec"
status: "done"
tags: ["spec", "tt-022"]
aliases: ["TT-022"]
related: []
updated: 2026-11-03
---

# Risk analysis: TT-022

_Status: draft for gate G2. Class A screen._

### RISK-TT-022-01: Project data leaves the app
- **Category:** security (ISO 27001)
- **Hazard / threat:** Someone without the right role downloads analytics, or nobody knows who downloaded what.
- **Sequence of events:** The export route checks less than the page does, or leaves no trace.
- **Harm:** Task titles (and later per-person numbers) end up outside the app.
- **Severity:** moderate  **Probability:** low  **Risk before mitigation:** not acceptable
- **Control:** REQ-TT-022-02, REQ-TT-022-08
- **Residual risk:** acceptable. Same service check as the page; each export is a security event.

### RISK-TT-022-02: Spreadsheet formula injection
- **Category:** security (ISO 27001)
- **Hazard / threat:** A task title such as `=HYPERLINK(...)` runs as a formula when the CSV is opened.
- **Sequence of events:** Anyone who can name a task plants a formula; an admin opens the export.
- **Harm:** Data sent to an outside address, or a misleading cell.
- **Severity:** moderate  **Probability:** low  **Risk before mitigation:** not acceptable
- **Control:** REQ-TT-022-03
- **Residual risk:** acceptable.

### RISK-TT-022-03: The file disagrees with the page
- **Category:** data integrity (GxP screen)
- **Hazard / threat:** A CSV built differently from the drill-down shows other numbers.
- **Sequence of events:** Two code paths compute the same list.
- **Harm:** Decisions made on wrong numbers.
- **Severity:** minor  **Probability:** medium  **Risk before mitigation:** acceptable
- **Control:** REQ-TT-022-01
- **Residual risk:** acceptable. The CSV is built from the same service functions as the drill-down.

## Privacy screen (GDPR)
- **Personal data processed:** task titles, and once TT-024 exists per-person work numbers, copied into files.
- **Lawful basis / special-category condition:** legitimate interest of the project (personal tool); no health data.
- **DPIA needed or updated:** no; revisit with TT-024's per-person export.
