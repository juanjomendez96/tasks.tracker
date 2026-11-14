---
title: "Risk analysis: TT-029"
summary: "Risk of TT-029: A status read from the wrong colour."
type: "spec"
status: "done"
tags: ["spec", "tt-029"]
aliases: ["TT-029"]
related: []
updated: 2026-11-04
---

# Risk analysis: TT-029

_Status: draft for gate G2. Class A screen._

### RISK-TT-029-01: A status read from the wrong colour
- **Category:** usability
- **Hazard / threat:** Two statuses share a colour, or a bar's colour does not match the legend, so the plan is misread.
- **Sequence of events:** Default colours collide; legend built from different data than the bars.
- **Harm:** A task thought to be in review is still in progress. No data changes.
- **Severity:** minor  **Probability:** low  **Risk before mitigation:** acceptable
- **Control:** REQ-TT-029-02, REQ-TT-029-04 (one function gives the colour to bars and legend); REQ-TT-029-03 (the box names the status in words)
- **Residual risk:** acceptable.

## Privacy screen (GDPR)
- **Personal data processed:** none new.
- **Lawful basis / special-category condition:** N/A
- **DPIA needed or updated:** no.
