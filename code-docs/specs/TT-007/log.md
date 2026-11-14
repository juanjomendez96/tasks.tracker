---
title: "Activity log: TT-007"
summary: "Append-only record of the phases, gates and agent work of TT-007."
type: "spec"
status: "draft"
tags: ["spec", "tt-007"]
aliases: ["TT-007"]
related: []
updated: 2026-11-03
---

# Activity log: TT-007

_Append-only. Add a row when something happens, not afterwards. Never edit or delete earlier rows; correct with a new row._

| Timestamp (UTC) | Phase | Actor | Action | Artifact |
|---|---|---|---|---|
| 2026-11-02T22:10Z | 0 | claude (claude-haiku-5-5) | Intake: TT-007 read from the tracker (feature, security-sensitive); project class A for all items per `docs/samd/config.md`; spec folder created | specs/TT-007/ |
| 2026-11-02T22:10Z | 1 | claude (claude-haiku-5-5) | Scope drafted with in and out of scope, affected items, regulatory impact screen and open questions O1 to O6. **G1 pending maintainer approval.** | scope.md |
| 2026-11-02T22:10Z | 2 | claude (claude-haiku-5-5) | Requirements drafted: 55 requirements (REQ-TT-007-01 to -55), EARS wording; proposals marked. Risk analysis drafted: 16 risks with controls, ISO 27001 checklist, GDPR screen. **G2 pending maintainer approval.** | requirements.md, risk.md |
| 2026-11-02T22:10Z | 3 | claude (claude-haiku-5-5) | Design drafted: data model, services, endpoints, migration plan, test access for e2e and CI, SOUP table, seven ADR titles (none written; `Proposed` status applies once numbered). Tasks drafted: 19 tasks in six slices, one test per requirement. **G3 pending maintainer approval** (Class A: G2 and G3 may be one approval). | design.md, tasks.md |
| 2026-11-02T22:10Z | 3 | claude (claude-haiku-5-5) | Note: G1, G2 and G3 are pending maintainer approval. The build proceeds on the maintainer's instruction to complete the backlog overnight. | log.md |
| 2026-11-03T00:30Z | 4 | claude (claude-sonnet-5-5) | Build: tasks 1 to 18 built test-first in six slices (one commit each) on the branch feat/tt-007-auth-rbac. Open questions O1 to O6 recorded as decided, pending the maintainer's confirmation (O1: plain HTTP sign-in stays allowed, cookie Secure only over HTTPS, SameSite=Lax). Migration 0010 rehearsed on a database holding projects and tasks (dump, upgrade, downgrade, upgrade, `alembic check`). Documentation (task 19) left to a separate change. **G1 to G3 are still pending the maintainer.** | tasks.md, verification.md |
- 2026-11-03: requirements superseded or changed by TT-026 (maintainer-approved D2 and REQ-TT-026-03/-06); notes added under them, their tests rewritten to the new rules.
