---
title: "Activity log: TT-022"
summary: "Append-only record of the phases, gates and agent work of TT-022."
type: "spec"
status: "done"
tags: ["spec", "tt-022"]
aliases: ["TT-022"]
related: []
updated: 2026-11-03
---

# Activity log: TT-022

_Append-only. Add a row when something happens, not afterwards. Never edit or delete earlier rows; correct with a new row._

| Timestamp (UTC) | Phase | Actor | Action | Artifact |
|---|---|---|---|---|
| 2026-11-03T17:40Z | 0 | claude (claude-opus-5-5) | Intake: TT-022 is slice f of TT-016 (export CSV + PDF), milestone v1.0.0, decisions D1-D10 of TT-016 apply (D6: browser print to PDF only) | tracker |
| 2026-11-03T17:50Z | 0-3 | claude (claude-opus-5-5) | Worktree `../tasks.tracker-tt-022`, branch `fix/tt-022-analytics-export`; spec drafted (8 requirements, 3 risks, 5 tasks); E1 (CSV built by the API), E2 (formula prefix), E3 (UTF-8 BOM, CRLF, ISO dates) proposed | specs/TT-022/ |
| 2026-11-03T17:50Z | 1-3 | pending | G1 and G2+G3 waiting for maintainer approval | scope.md, requirements.md, risk.md, design.md, tasks.md |
| 2026-11-03T18:30Z | 1 | maintainer | G1 approved (scope with the proposed decisions) | scope.md |
| 2026-11-03T18:30Z | 2+3 | maintainer | G2+G3 approved (Class A, one approval) together with the other TT-016 slices | requirements.md, risk.md, design.md, tasks.md |
| 2026-11-03T19:40Z | 4 | claude (claude-opus-5-5) | Tasks 1 to 5 built test-first on fix/tt-022-analytics-export. Deviations: tasks 3 and 4 committed together (shared files); `DrillRow` unchanged — the CSV adds priority, due date and days from the shared `analytics.drill()` items (`TaskRow.priority` added); ExportMenu closes on Escape or after a pick; charts stop animating on `beforeprint` (print emulation does not fire a media change); the sidebar wrapper is hidden on paper too | backend/, frontend/, e2e/ |
| 2026-11-03T19:40Z | 5 | claude (claude-opus-5-5) | Verification: pytest 276 passed; e2e 94/95 then 95/95 (members.spec flake from TT-012 noted in verification.md); README and CLAUDE.md updated | verification.md |
| 2026-11-03T19:40Z | 6 | pending | G4 waiting for maintainer approval | verification.md |
| 2026-11-03T20:10Z | 6 | maintainer | G4 approved (docs, PR summary and verification); PR may be created | verification.md |
| 2026-11-03T21:00Z | 4-5 | claude (claude-opus-5-5) | Merged TT-017 into this branch: conflicts in analytics.py (drill() now takes TT-017's group/days/bucket/milestone and item_days prefers the KPI's own days), CLAUDE.md and the matrix. Found by a new failing test: the CSV endpoint dropped TT-017's parameters; fixed, and each tab now lists its own Export items (Dates added). pytest 285 passed; e2e 98/98 twice | backend/, frontend/src/features/analytics, e2e/tests/analytics-export.spec.ts, CLAUDE.md |
