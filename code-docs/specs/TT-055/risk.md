---
title: "Risk analysis: TT-055"
summary: "Risk of TT-055: Work hidden by a forgotten filter."
type: "spec"
status: "done"
tags: ["spec", "tt-055"]
aliases: ["TT-055"]
related: []
updated: 2026-11-07
---

# Risk analysis: TT-055

_Status: G2 approved by the main session on the maintainer's behalf (delegation, 2026-11-07). Class A screen._

### RISK-TT-055-01: Work hidden by a forgotten filter
- **Category:** usability
- **Hazard / threat:** a board or roadmap opened from a link with a milestone filter looks complete, so work outside the milestone is missed.
- **Sequence of events:** the filter is not shown as active.
- **Harm:** a missed task.
- **Severity:** minor  **Probability:** low  **Risk before mitigation:** acceptable
- **Control:** REQ-TT-055-01 (counted among the active filters, cleared by "Clear n filters", shown in the select), REQ-TT-055-03 (the select shows the milestone)
- **Residual risk:** acceptable.
