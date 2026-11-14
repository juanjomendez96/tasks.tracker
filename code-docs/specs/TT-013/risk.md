---
title: "Risk analysis: TT-013"
summary: "Risk of TT-013: Work hidden in a collapsed column; Stored preference breaks the board."
type: "spec"
status: "done"
tags: ["spec", "tt-013"]
aliases: ["TT-013"]
related: []
updated: 2026-11-03
---

# Risk analysis: TT-013

_Status: draft for gate G2. Class A screen._

### RISK-TT-013-01: Work hidden in a collapsed column
- **Category:** data integrity (GxP screen)
- **Hazard / threat:** A person forgets that a collapsed column holds tasks, or that it is over its WIP limit.
- **Sequence of events:** The column is collapsed and shows nothing about its content.
- **Harm:** Tasks overlooked. No safety harm.
- **Severity:** minor  **Probability:** medium  **Risk before mitigation:** acceptable
- **Control:** REQ-TT-013-02
- **Residual risk:** acceptable. The strip keeps the count and the warning.

### RISK-TT-013-02: Stored preference breaks the board
- **Category:** data integrity (GxP screen)
- **Hazard / threat:** Blocked or corrupt browser storage throws and blanks the board.
- **Sequence of events:** Private mode, cleared storage, or a value from an older version.
- **Harm:** The board does not render.
- **Severity:** moderate  **Probability:** low  **Risk before mitigation:** not acceptable
- **Control:** REQ-TT-013-04
- **Residual risk:** acceptable. Every read and write is guarded; unknown ids are ignored.

## Privacy screen (GDPR)
- **Personal data processed:** none (column ids in the browser).
- **Lawful basis / special-category condition:** N/A
- **DPIA needed or updated:** no.
