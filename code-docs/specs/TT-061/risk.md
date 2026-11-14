---
title: "Risk analysis: TT-061"
summary: "Risk of TT-061: Running work is hidden; Blocked or broken storage breaks the page."
type: "spec"
status: "done"
tags: ["spec", "tt-061"]
aliases: ["TT-061"]
related: []
updated: 2026-11-07
---

# Risk analysis: TT-061

_Status: G2 approved by the main session on the maintainer's behalf (delegation, 2026-11-07). Class A screen._

### RISK-TT-061-01: Running work is hidden
- **Category:** usability
- **Hazard / threat:** a session's running agents are collapsed away, so live work goes unnoticed.
- **Sequence of events:** a collapsed-by-default rule without exceptions.
- **Harm:** someone misses an agent that is still running.
- **Severity:** minor  **Probability:** medium  **Risk before mitigation:** acceptable
- **Control:** REQ-TT-061-02 (a session with an open agent starts expanded), REQ-TT-061-01 (the collapsed row says how many are open)
- **Residual risk:** acceptable.

### RISK-TT-061-02: Blocked or broken storage breaks the page
- **Category:** reliability
- **Hazard / threat:** `localStorage` throws (private window, blocked site data) or holds an old value.
- **Sequence of events:** an unguarded read or write.
- **Harm:** the Sessions page fails to render.
- **Severity:** minor  **Probability:** low  **Risk before mitigation:** acceptable
- **Control:** REQ-TT-061-03 (every access guarded; a bad value means no choice)
- **Residual risk:** acceptable.
