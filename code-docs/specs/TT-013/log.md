---
title: "Activity log: TT-013"
summary: "Append-only record of the phases, gates and agent work of TT-013."
type: "spec"
status: "done"
tags: ["spec", "tt-013"]
aliases: ["TT-013"]
related: []
updated: 2026-11-03
---

# Activity log: TT-013

_Append-only. Add a row when something happens, not afterwards. Never edit or delete earlier rows; correct with a new row._

| Timestamp (UTC) | Phase | Actor | Action | Artifact |
|---|---|---|---|---|
| 2026-11-03T13:30Z | 1 | maintainer | Asked for collapsible columns; chose personal, per-browser collapse and a separate ticket from column customisation | scope.md D1 |
| 2026-11-03T13:35Z | 0 | claude (claude-opus-5-5) | TT-013 created; worktree `../tasks.tracker-tt-013`, branch `fix/tt-013-collapsible-columns`; spec drafted (5 requirements, 2 risks, 4 tasks); D2 and D3 proposed | specs/TT-013/ |
| 2026-11-03T13:35Z | 1-3 | pending | G1 and G2+G3 waiting for maintainer approval | scope.md, requirements.md, risk.md, design.md, tasks.md |
| 2026-11-03T13:50Z | 1 | maintainer | G1 approved (scope with the proposed decisions) | scope.md |
| 2026-11-03T13:50Z | 2+3 | maintainer | G2+G3 approved (Class A, one approval): requirements, risk, design and tasks | requirements.md, risk.md, design.md, tasks.md |
| 2026-11-03T14:20Z | 4-5 | claude (claude-opus-5-5) | Tasks 1 to 4 built test-first: 6 Playwright tests seen failing, then passing; the drop test exposed a collision defect, fixed. Full e2e 82/82 twice; tsc clean. README and CLAUDE.md updated; verification filled | frontend/src/features/board, e2e/tests/columns.spec.ts, README.md, CLAUDE.md |
| 2026-11-03T14:20Z | 6 | pending | G4 waiting for maintainer approval | verification.md |
| 2026-11-03T14:22Z | 5 | claude (claude-opus-5-5) | Correction: verification rows named 26dab00 (the commit before the code); the runs were made on the code of e880b64 | verification.md |
| 2026-11-03T15:20Z | 6 | maintainer | G4 approved (docs, PR summary and verification); PR may be created | verification.md |
