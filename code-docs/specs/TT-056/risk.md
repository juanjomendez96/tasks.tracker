---
title: "Risk analysis: TT-056"
summary: "Risk of TT-056: A path into a column skips the check; The UI and the server disagree; A rule is changed by someone who should not and 1 more."
type: "spec"
status: "done"
tags: ["spec", "tt-056"]
aliases: ["TT-056"]
related: []
updated: 2026-11-07
---

# Risk analysis: TT-056

_Status: G2 approved by the main session on the maintainer's behalf (delegation, 2026-11-07). Class A screen._

### RISK-TT-056-01: A path into a column skips the check
- **Category:** data integrity
- **Hazard / threat:** a task reaches a ruled column through a path that does not call the check (create, another board, MCP, a picker, promote idea).
- **Sequence of events:** a new way into a column is added later, or an existing one calls its own code.
- **Harm:** the board's workflow promise is broken silently (e.g. Done without an output).
- **Severity:** minor  **Probability:** medium  **Risk before mitigation:** acceptable
- **Control:** REQ-TT-056-04, REQ-TT-056-05, REQ-TT-056-26 (one service called from `create_task` and `move_task`, which every path uses; tests per path)
- **Residual risk:** acceptable. Structural relocations (deleting a column or board) are not checked by design (D8).

### RISK-TT-056-02: The UI and the server disagree
- **Category:** usability
- **Hazard / threat:** the board shows a column as open but the server refuses, or the other way round.
- **Sequence of events:** the UI re-implements a rule, or the refusals are computed by different code.
- **Harm:** confusing drags; people stop trusting the board.
- **Severity:** minor  **Probability:** medium  **Risk before mitigation:** acceptable
- **Control:** REQ-TT-056-25, REQ-TT-056-28 (the same predicates build `refused` and the move check; the UI only reads `refused` and shows the server's message on a refusal)
- **Residual risk:** acceptable.

### RISK-TT-056-03: A rule is changed by someone who should not
- **Category:** security (access rights)
- **Hazard / threat:** an editor or Claude turns a rule off to get a task past it.
- **Sequence of events:** a route or tool that changes rules without the admin check.
- **Harm:** D1 bypassed.
- **Severity:** minor  **Probability:** low  **Risk before mitigation:** acceptable
- **Control:** REQ-TT-056-01, REQ-TT-056-02, REQ-TT-056-26 (admin-only route, every change in the activity, no MCP tool)
- **Residual risk:** acceptable.

### RISK-TT-056-04: Rules that name deleted things lock a column
- **Category:** usability
- **Hazard / threat:** a rule keeps a deleted column or field and refuses every move.
- **Sequence of events:** a column or custom field is deleted while a rule names it.
- **Harm:** a column nobody can enter until an admin finds the stale rule.
- **Severity:** minor  **Probability:** medium  **Risk before mitigation:** acceptable
- **Control:** REQ-TT-056-03, REQ-TT-056-13
- **Residual risk:** acceptable.
