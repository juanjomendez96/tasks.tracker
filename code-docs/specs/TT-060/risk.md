---
title: "Risk analysis: TT-060"
summary: "Risk of TT-060: Rows jump around between loads; A subtask is separated from its parent."
type: "spec"
status: "done"
tags: ["spec", "tt-060"]
aliases: ["TT-060"]
related: []
updated: 2026-11-07
---

# Risk analysis: TT-060

_Status: G2 approved by the main session on the maintainer's behalf (delegation, 2026-11-07). Class A screen._

### RISK-TT-060-01: Rows jump around between loads
- **Category:** usability
- **Hazard / threat:** an unstable order (equal keys) reshuffles rows on each refresh.
- **Sequence of events:** two bars with the same start and due date.
- **Harm:** people lose their place on the timeline.
- **Severity:** minor  **Probability:** low  **Risk before mitigation:** acceptable
- **Control:** REQ-TT-060-02 (the old board order, ending in the id, breaks every tie)
- **Residual risk:** acceptable.

### RISK-TT-060-02: A subtask is separated from its parent
- **Category:** usability
- **Hazard / threat:** sorting by start pulls a subtask away from its parent.
- **Sequence of events:** a subtask that starts before its parent.
- **Harm:** the hierarchy is no longer readable.
- **Severity:** minor  **Probability:** medium  **Risk before mitigation:** acceptable
- **Control:** REQ-TT-060-03
- **Residual risk:** acceptable.
