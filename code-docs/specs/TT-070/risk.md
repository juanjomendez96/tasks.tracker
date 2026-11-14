---
title: "Risk analysis: TT-070"
summary: "Risk of TT-070: Idea-only fields leak into tasks; Values lost by narrowing or deleting a field; A stale value blocks promotion and 2 more."
type: "spec"
status: "done"
tags: ["spec", "tt-070"]
aliases: ["TT-070"]
related: []
updated: 2026-11-13
---

# Risk analysis: TT-070

_Status: G2 approved 2026-11-13. Class A._

### RISK-TT-070-01: Idea-only fields leak into tasks
- **Category:** functional regression
- **Hazard / threat:** a definition meant for ideas shows on the board, in the task dialog, in column rules or is accepted as a task value.
- **Sequence of events:** every task code path reads all of a project's definitions.
- **Harm:** confusing task UI; existing tasks and rules misbehave.
- **Severity:** minor  **Probability:** medium  **Risk before mitigation:** acceptable
- **Control:** REQ-TT-070-01 (task code reads only definitions that apply to tasks; existing rows default to `tasks`)
- **Residual risk:** acceptable.

### RISK-TT-070-02: Values lost by narrowing or deleting a field
- **Category:** data loss
- **Hazard / threat:** an admin changes "applies to" or deletes a field and values vanish unexpectedly.
- **Sequence of events:** a click in Settings.
- **Harm:** lost information, no undo.
- **Severity:** minor  **Probability:** low  **Risk before mitigation:** acceptable
- **Control:** REQ-TT-070-05 (only values the definition no longer covers are removed), REQ-TT-070-08 (confirmation first)
- **Residual risk:** acceptable.

### RISK-TT-070-03: A stale value blocks promotion
- **Category:** functional
- **Hazard / threat:** a shared select value whose option was later removed fails task validation and promotion errors out.
- **Sequence of events:** select options replaced after an idea was filled in.
- **Harm:** an idea cannot be turned into tasks.
- **Severity:** minor  **Probability:** low  **Risk before mitigation:** acceptable
- **Control:** REQ-TT-070-06 (values that no longer validate are skipped)
- **Residual risk:** acceptable.

### RISK-TT-070-04: Idea values written or read without access
- **Category:** security (authorization)
- **Hazard / threat:** a reader changes idea fields, or a person outside the project learns of them.
- **Sequence of events:** a PATCH or GET on an idea.
- **Harm:** unauthorised change or disclosure of project data.
- **Severity:** moderate  **Probability:** low  **Risk before mitigation:** acceptable
- **Control:** REQ-TT-070-03 (the idea's own `authorize` decides; no new route)
- **Residual risk:** acceptable.

### RISK-TT-070-05: Migration on existing data
- **Category:** data integrity
- **Hazard / threat:** the new columns break existing rows or leave the models and database out of step.
- **Sequence of events:** `make migrate` on a populated database.
- **Harm:** the API fails or existing fields stop applying to tasks.
- **Severity:** moderate  **Probability:** low  **Risk before mitigation:** acceptable
- **Control:** REQ-TT-070-01 (server defaults `tasks` and `{}`, so no backfill; `alembic check` clean, upgrade tested on a populated database)
- **Residual risk:** acceptable.
