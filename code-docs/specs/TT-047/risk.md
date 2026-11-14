---
title: "Risk analysis: TT-047"
summary: "Risk of TT-047: Probing for accounts through the inventor; A personal project's idea is offered to someone else; The backfill writes the wrong person or touches the audit.."
type: "spec"
status: "done"
tags: ["spec", "tt-047"]
aliases: ["TT-047"]
related: []
updated: 2026-11-07
---

# Risk analysis: TT-047

_Status: G2 approved by the main session on the maintainer's behalf (delegation, 2026-11-07). Class A screen._

### RISK-TT-047-01: Probing for accounts through the inventor
- **Category:** security (confidentiality)
- **Hazard / threat:** someone sends usernames or ids as inventor to learn which accounts exist or who is disabled.
- **Sequence of events:** MCP `inventor` or REST `inventor_id` with guesses; different messages would tell them apart.
- **Harm:** account enumeration.
- **Severity:** minor  **Probability:** medium  **Risk before mitigation:** acceptable
- **Control:** REQ-TT-047-02 (one message for unknown, disabled and not allowed), REQ-TT-047-06
- **Residual risk:** acceptable.

### RISK-TT-047-02: A personal project's idea is offered to someone else
- **Category:** security (access rights)
- **Hazard / threat:** the candidate list of a personal project's idea shows other people, or someone is named on an idea of a project they cannot see.
- **Sequence of events:** a rule that reads memberships directly instead of the personal-project rule (ADR-0012).
- **Harm:** a person's private project linked to others; usernames shown outside their project.
- **Severity:** minor  **Probability:** low  **Risk before mitigation:** acceptable
- **Control:** REQ-TT-047-02, REQ-TT-047-05 (`permissions.readers()` gives only the owner on a personal project; the candidate list needs read access to the idea)
- **Residual risk:** acceptable.

### RISK-TT-047-03: The backfill writes the wrong person or touches the audit trail
- **Category:** data integrity
- **Hazard / threat:** the migration picks a row of another entity type, or alters `activity_log`.
- **Sequence of events:** a join on `entity_id` without `entity_type`, or an update on the append-only table.
- **Harm:** wrong inventors on old ideas; a migration that fails on the trigger.
- **Severity:** minor  **Probability:** low  **Risk before mitigation:** acceptable
- **Control:** REQ-TT-047-07 (a test on a scratch database; a rehearsal on a restored copy of the dev DB after a `pg_dump`)
- **Residual risk:** acceptable.
