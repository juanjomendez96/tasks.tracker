---
title: "Risk analysis: TT-058"
summary: "Risk of TT-058: Counts or progress reveal ideas or tasks the person cannot.; A drag changes a status by accident; A badge is unreadable in a theme and 1 more."
type: "spec"
status: "done"
tags: ["spec", "tt-058"]
aliases: ["TT-058"]
related: []
updated: 2026-11-07
---

# Risk analysis: TT-058

_Status: G2 approved by the main session on the maintainer's behalf (delegation, 2026-11-07). Class A screen._

### RISK-TT-058-01: Counts or progress reveal ideas or tasks the person cannot see
- **Category:** security (confidentiality)
- **Hazard / threat:** the counts or task refs include other projects' ideas or tasks.
- **Sequence of events:** a new query that forgets `visible_clause` or the project check.
- **Harm:** titles or numbers from a project the person has no access to.
- **Severity:** minor  **Probability:** low  **Risk before mitigation:** acceptable
- **Control:** REQ-TT-058-04, REQ-TT-058-06 (the same project check as the list; task refs only for listed ideas, whose tasks are in the same project)
- **Residual risk:** acceptable.

### RISK-TT-058-02: A drag changes a status by accident
- **Category:** data integrity / usability
- **Hazard / threat:** a promoted idea is dragged out of Turned into tasks, or a drop on Turned into tasks is taken as done.
- **Sequence of events:** a slip of the mouse or a touch scroll that starts a drag.
- **Harm:** the idea's state no longer says that tasks were made.
- **Severity:** minor  **Probability:** medium  **Risk before mitigation:** acceptable
- **Control:** REQ-TT-058-03, REQ-TT-058-08 (a question before leaving; Make tasks must be completed), REQ-TT-058-09 (a 250 ms hold before a touch drag)
- **Residual risk:** acceptable.

### RISK-TT-058-03: A badge is unreadable in a theme
- **Category:** usability (accessibility)
- **Hazard / threat:** the tinted badge text falls below contrast in a preset or mode.
- **Sequence of events:** a preset changes a token.
- **Harm:** status unreadable for some people.
- **Severity:** minor  **Probability:** low  **Risk before mitigation:** acceptable
- **Control:** REQ-TT-058-02
- **Residual risk:** acceptable.

### RISK-TT-058-04: The list gets slow with progress
- **Category:** performance
- **Hazard / threat:** a request or query per idea.
- **Sequence of events:** progress loaded per row.
- **Harm:** a slow Ideas page on large projects.
- **Severity:** minor  **Probability:** low  **Risk before mitigation:** acceptable
- **Control:** REQ-TT-058-06
- **Residual risk:** acceptable.
