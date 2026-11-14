---
title: "Risk analysis: TT-065"
summary: "Risk of TT-065: Home shows an idea, session or task from a project the.; Home's numbers disagree with Analytics or with their own.; Splitting Analytics' context opens Analytics to non-admins and 1 more."
type: "spec"
status: "done"
tags: ["spec", "tt-065"]
aliases: ["TT-065"]
related: []
updated: 2026-11-07
---

# Risk analysis: TT-065

_Status: G2 approved by the main session on the maintainer's behalf (delegation, 2026-11-07). Class A screen._

### RISK-TT-065-01: Home shows an idea, session or task from a project the person cannot see
- **Category:** security (access rights)
- **Hazard / threat:** my numbers or ideas include a project I left; another person's sessions show up, as they do for an application admin on the Sessions page.
- **Sequence of events:** a query without `permissions.visible_clause`; reusing `list_sessions` without the owner filter.
- **Harm:** confidential titles, branches or activity leak.
- **Severity:** minor  **Probability:** medium  **Risk before mitigation:** acceptable
- **Control:** REQ-TT-065-01, REQ-TT-065-03, REQ-TT-065-04, REQ-TT-065-05
- **Residual risk:** acceptable.

### RISK-TT-065-02: Home's numbers disagree with Analytics or with their own lists
- **Category:** data integrity
- **Hazard / threat:** a second way of counting done tasks or lead time gives different numbers.
- **Sequence of events:** Home computes with its own queries.
- **Harm:** people stop trusting the numbers.
- **Severity:** minor  **Probability:** medium  **Risk before mitigation:** acceptable
- **Control:** REQ-TT-065-01, REQ-TT-065-02 (Analytics' own functions; every count is a list's length)
- **Residual risk:** acceptable.

### RISK-TT-065-03: Splitting Analytics' context opens Analytics to non-admins
- **Category:** security (access rights)
- **Hazard / threat:** the loader without the admin check gets called from an Analytics route.
- **Sequence of events:** refactor of `_context`.
- **Harm:** project numbers reach editors (TT-036).
- **Severity:** minor  **Probability:** low  **Risk before mitigation:** acceptable
- **Control:** REQ-TT-065-01 (Home loads only the caller's own tasks); the existing Analytics access tests stay green.
- **Residual risk:** acceptable.

### RISK-TT-065-04: Per-person numbers become a ranking
- **Category:** usability / people
- **Hazard / threat:** other people's numbers are shown or compared.
- **Sequence of events:** a block that lists people.
- **Harm:** against the TT-024 rule.
- **Severity:** minor  **Probability:** low  **Risk before mitigation:** acceptable
- **Control:** REQ-TT-065-01, REQ-TT-065-02, REQ-TT-065-03 (only the caller's tasks and ideas)
- **Residual risk:** acceptable.
