---
title: "Risk: TT-063"
summary: "Risk of TT-063: The number reveals a hidden idea."
type: "spec"
status: "done"
tags: ["spec", "tt-063"]
aliases: ["TT-063"]
related: []
updated: 2026-11-07
---

# Risk: TT-063

_Status: G2 approved by the main session on the maintainer's behalf (delegation, 2026-11-07)._

### RISK-TT-063-01: The number reveals a hidden idea
- **Category:** security
- **Hazard / threat:** an id lookup bypasses the project access check.
- **Sequence of events:** someone types `#<id>` of an idea in a project they cannot see.
- **Harm:** the title of an idea they may not read.
- **Severity:** minor  **Probability:** low  **Risk before mitigation:** acceptable
- **Control:** REQ-TT-063-03 (the id match is one more `OR` inside the same `visible_clause` query; a test checks an outsider finds nothing)
- **Residual risk:** acceptable.
