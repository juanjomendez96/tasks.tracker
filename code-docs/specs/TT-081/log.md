---
title: "Activity log: TT-081"
summary: "Record TT-081 decisions and evidence."
type: "spec"
status: "draft"
tags: ["spec", "tt-081"]
aliases: ["TT-081"]
related: []
updated: 2026-12-30
---

# Activity log: TT-081

_Append-only. Add a row when something happens, not afterwards. Never edit or delete earlier rows; correct with a new row._

| Timestamp (UTC) | Phase | Actor | Action | Artifact |
|---|---|---|---|---|
| 2026-12-30T19:04:01Z | 0 | codex (GPT-6) | Intake: frontend feature, Class A | code-docs/specs/TT-081/ |
| 2026-12-30T19:04:01Z | 1 | codex (GPT-6) | Scope drafted for G1 | scope.md |
| 2026-12-30T19:05:48Z | 1 | user (maintainer) | G1 approved for the version display in the account menu | scope.md |
| 2026-12-30T19:05:58Z | 2 | codex (GPT-6) | Drafted two requirements and linked their risk controls | requirements.md, risk.md |
| 2026-12-30T19:05:58Z | 3 | codex (GPT-6) | Drafted build-time metadata and account-menu design. Draft trace has only pending approvals and test evidence. G2+G3 pending. | design.md, tasks.md |
| 2026-12-30T19:08:15Z | 2+3 | user (maintainer) | G2+G3 approved | requirements.md, risk.md, design.md, tasks.md |
| 2026-12-30T19:09:14Z | 4 | codex (GPT-6) | Red: both Playwright tests reached the open menu and failed on the missing v0.0.54 label | e2e/tests/app-version.spec.ts, e2e/tests/phone/app-version.spec.ts |
| 2026-12-30T19:10:26Z | 4 | codex (GPT-6) | Green: both focused browser tests passed and produced desktop and phone screenshots | frontend/, e2e/evidence/ |
| 2026-12-30T19:17:34Z | 5 | reviewer (GPT-6) | Independent review found no actionable gaps | 7184f1f |
| 2026-12-30T19:17:34Z | 5 | codex (GPT-6) | Both TT-081 browser cases passed. Full check has one baseline phone roadmap failure. Separate site suite passed. Ticket trace is clean. | verification.md |
| 2026-12-30T19:17:34Z | 6 | codex (GPT-6) | Updated docs, regenerated traceability, captured screenshots and prepared G4 review | code-docs/samd/traceability.md, verification.md |
| 2026-12-31T07:22Z | 5+6 | Codex | Integrated PR #67, regenerated the matrix and verified 60dc264. Full checks and ticket trace passed. G4 pending. | verification.md |
| 2026-12-31T07:51Z | 6 | user (maintainer) | G4 approved for TT-081 and the reviewed PR draft. | verification.md |
