---
title: "Risk analysis: TT-017"
summary: "Risk of TT-017: A number disagrees with its list; Misleading date maths; The page gets slow."
type: "spec"
status: "done"
tags: ["spec", "tt-017"]
aliases: ["TT-017"]
related: []
updated: 2026-11-03
---

# Risk analysis: TT-017

_Status: draft for gate G2. Class A screen._

### RISK-TT-017-01: A number disagrees with its list
- **Category:** data integrity (GxP screen)
- **Hazard / threat:** A tile or bar is computed one way and its drill-down another.
- **Sequence of events:** Two code paths for one KPI.
- **Harm:** Wrong conclusions from analytics. No data changes.
- **Severity:** minor  **Probability:** medium  **Risk before mitigation:** not acceptable
- **Control:** REQ-TT-017-12
- **Residual risk:** acceptable. Each number is the length of an item list; tests check both.

### RISK-TT-017-02: Misleading date maths
- **Category:** data integrity (GxP screen)
- **Hazard / threat:** Off-by-one days, wrong time zone, or a due date edited after the fact makes a task look on time or late wrongly.
- **Sequence of events:** UTC dates compared with local due dates; current due date used (P2).
- **Harm:** A wrong on-time rate or overdue age.
- **Severity:** minor  **Probability:** medium  **Risk before mitigation:** acceptable
- **Control:** REQ-TT-017-04, REQ-TT-017-07, REQ-TT-017-08
- **Residual risk:** acceptable. Local dates throughout with tests on the boundaries; P2 is stated on the page.

### RISK-TT-017-03: The page gets slow
- **Category:** usability (performance)
- **Hazard / threat:** More numbers and a 365-day window push the page past its budget.
- **Sequence of events:** Extra queries per KPI, or per-milestone queries.
- **Harm:** People stop using Analytics.
- **Severity:** minor  **Probability:** medium  **Risk before mitigation:** acceptable
- **Control:** REQ-TT-017-14
- **Residual risk:** acceptable. Everything is computed from the one context load (plus one milestones query).

## Privacy screen (GDPR)
- **Personal data processed:** none new.
- **Lawful basis / special-category condition:** N/A
- **DPIA needed or updated:** no.
