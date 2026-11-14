---
title: "Risk analysis: TT-066"
summary: "Risk of TT-066: The redesign drops something Home did; Text becomes unreadable in some theme; The page scrolls sideways on a phone."
type: "spec"
status: "done"
tags: ["spec", "tt-066"]
aliases: ["TT-066"]
related: []
updated: 2026-11-07
---

# Risk analysis: TT-066

_Status: G2 approved by the main session on the maintainer's behalf (delegation, 2026-11-07). Class A screen._

### RISK-TT-066-01: The redesign drops something Home did
- **Category:** usability (regression)
- **Hazard / threat:** the column picker stops marking refused columns, `?task=` no longer opens the dialog, filters or Show stop reaching the URL, or `/me` links break.
- **Sequence of events:** rewriting To do as My tasks.
- **Harm:** tasks moved where a rule refuses them without a hint; links stop working.
- **Severity:** minor  **Probability:** medium  **Risk before mitigation:** acceptable
- **Control:** REQ-TT-066-03 (TT-064's To do checks kept in the same test), REQ-TT-066-02
- **Residual risk:** acceptable.

### RISK-TT-066-02: Text becomes unreadable in some theme
- **Category:** usability (accessibility)
- **Hazard / threat:** warning tiles or pills put coloured text on a tint.
- **Sequence of events:** new colour combinations outside the token rules.
- **Harm:** numbers hard to read in one of the 8 themes.
- **Severity:** minor  **Probability:** low  **Risk before mitigation:** acceptable
- **Control:** REQ-TT-066-01 (text stays `ink`/`ink-soft` on `surface` tints; colour only on icons, borders and tints)
- **Residual risk:** acceptable.

### RISK-TT-066-03: The page scrolls sideways on a phone
- **Category:** usability
- **Hazard / threat:** the 5 tiles or a row are wider than the screen.
- **Sequence of events:** a fixed tile width in a row.
- **Harm:** the page frame moves (TT-052).
- **Severity:** minor  **Probability:** medium  **Risk before mitigation:** acceptable
- **Control:** REQ-TT-066-04
- **Residual risk:** acceptable.
