---
title: "Risk analysis: TT-067"
summary: "Risk of TT-067: A rule edit is lost or applied wrongly; An admin believes a rule covers a column it does not; A path into a column skips the check and 2 more."
type: "spec"
status: "done"
tags: ["spec", "tt-067"]
aliases: ["TT-067"]
related: []
updated: 2026-11-07
---

# Risk analysis: TT-067

_Status: G2 approved by the main session on the maintainer's behalf (delegation, 2026-11-07). Class A screen._

### RISK-TT-067-01: A rule edit is lost or applied wrongly
- **Category:** data integrity
- **Hazard / threat:** a refetch overwrites local state between clicks, so the saved rules differ from what the admin clicked (the observed flip).
- **Sequence of events:** quick clicks, each a `PUT`, while SSE invalidations refetch the board.
- **Harm:** a rule the admin believes is on is off; tasks enter columns they should not.
- **Severity:** moderate  **Probability:** high (observed)  **Risk before mitigation:** unacceptable
- **Control:** REQ-TT-067-01, REQ-TT-067-02, REQ-TT-067-04
- **Residual risk:** acceptable.

### RISK-TT-067-02: An admin believes a rule covers a column it does not
- **Category:** usability
- **Hazard / threat:** "assignee before Todo" read as "before work starts"; a task skips Todo.
- **Sequence of events:** a rule ticked on one column only.
- **Harm:** unassigned work in progress.
- **Severity:** minor  **Probability:** high (observed)  **Risk before mitigation:** unacceptable
- **Control:** REQ-TT-067-07, REQ-TT-067-08, REQ-TT-067-09
- **Residual risk:** acceptable: the per-column ticks stay, by design.

### RISK-TT-067-03: A path into a column skips the check
- **Category:** security (integrity)
- **Hazard / threat:** a route or tool that sets `column_id` without `column_rules.check`.
- **Sequence of events:** a new way to create or move tasks.
- **Harm:** rules silently bypassed.
- **Severity:** moderate  **Probability:** low  **Risk before mitigation:** acceptable
- **Control:** REQ-TT-067-10, REQ-TT-067-11
- **Residual risk:** acceptable.

### RISK-TT-067-04: Unsaved edits are thrown away by leaving
- **Category:** usability
- **Hazard / threat:** a draft lost by a link, a board switch or closing the dialog.
- **Sequence of events:** navigation with a draft open.
- **Harm:** work lost; the admin thinks the rules were saved.
- **Severity:** minor  **Probability:** medium  **Risk before mitigation:** acceptable
- **Control:** REQ-TT-067-03, REQ-TT-067-01 (the Unsaved changes mark)
- **Residual risk:** acceptable: Back/Forward is not stopped (scope D3).

### RISK-TT-067-05: The history shows rules to people who should not see them
- **Category:** security (confidentiality)
- **Hazard / threat:** the new route answers for a board the caller cannot see.
- **Sequence of events:** an outsider calls the route with a board id.
- **Harm:** rule configuration disclosed.
- **Severity:** minor  **Probability:** low  **Risk before mitigation:** acceptable
- **Control:** REQ-TT-067-06 (404 for a board that cannot be seen)
- **Residual risk:** acceptable.
