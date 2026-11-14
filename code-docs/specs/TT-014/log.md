---
title: "Activity log: TT-014"
summary: "Append-only record of the phases, gates and agent work of TT-014."
type: "spec"
status: "done"
tags: ["spec", "tt-014"]
aliases: ["TT-014"]
related: []
updated: 2026-11-03
---

# Activity log: TT-014

_Append-only. Add a row when something happens, not afterwards. Never edit or delete earlier rows; correct with a new row._

| Timestamp (UTC) | Phase | Actor | Action | Artifact |
|---|---|---|---|---|
| 2026-11-03T13:30Z | 1 | maintainer | Asked for per-board column customisation; chose project admins only and editing on the board itself | scope.md D1, D2 |
| 2026-11-03T13:40Z | 0 | claude (claude-opus-5-5) | TT-014 created; worktree `../tasks.tracker-tt-014`, branch `fix/tt-014-board-columns` on top of TT-013; spec drafted (7 requirements, 2 risks, 7 tasks); D3 and D4 proposed; no backend change needed (column API complete) | specs/TT-014/ |
| 2026-11-03T13:40Z | 1-3 | pending | G1 and G2+G3 waiting for maintainer approval | scope.md, requirements.md, risk.md, design.md, tasks.md |
| 2026-11-03T13:50Z | 1 | maintainer | G1 approved (scope with the proposed decisions) | scope.md |
| 2026-11-03T13:50Z | 2+3 | maintainer | G2+G3 approved (Class A, one approval): requirements, risk, design and tasks | requirements.md, risk.md, design.md, tasks.md |
| 2026-11-03T15:10Z | 3 | claude (claude-opus-5-5) | Design deviation: the column menu is a dialog (existing Dialog component), not a Radix popover, because @radix-ui/react-popover is not installed and adding it would be a new SOUP item. Delete uses ConfirmDialog with a target-column picker instead of moving Settings' ConfirmDelete (which always asks inline). Behaviour and requirements unchanged | design.md |
| 2026-11-03T15:10Z | 4-5 | claude (claude-opus-5-5) | Tasks 1 to 7 built test-first: 7 Playwright tests seen failing, then passing. Full e2e 89/89 twice; tsc clean. README and CLAUDE.md updated; verification filled | frontend/src/features/board, e2e/tests/board-columns.spec.ts, README.md, CLAUDE.md |
| 2026-11-03T15:10Z | 6 | pending | G4 waiting for maintainer approval | verification.md |
| 2026-11-03T15:20Z | 6 | maintainer | G4 approved (docs, PR summary and verification); PR may be created | verification.md |
