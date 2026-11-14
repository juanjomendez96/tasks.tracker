---
title: "Activity log: TT-020"
summary: "Append-only record of the phases, gates and agent work of TT-020."
type: "spec"
status: "done"
tags: ["spec", "tt-020"]
aliases: ["TT-020"]
related: []
updated: 2026-11-03
---

# Activity log: TT-020

_Append-only. Add a row when something happens, not afterwards. Never edit or delete earlier rows; correct with a new row._

| Timestamp (UTC) | Phase | Actor | Action | Artifact |
|---|---|---|---|---|
| 2026-11-03T18:00Z | 0 | claude (claude-opus-5-5) | Intake: slice d of TT-016 (decisions D1–D10 recorded there); worktree `../tasks.tracker-tt-020`, branch `fix/tt-020-analytics-boards-subtasks` | tracker |
| 2026-11-03T18:30Z | 1-3 | claude (claude-opus-5-5) | Spec drafted: 7 requirements, 2 risks, 6 tasks; depends on TT-017 (tabs) and TT-018 (rework); P1–P3 proposed | specs/TT-020/ |
| 2026-11-03T18:30Z | 1 | pending | G1 waiting for maintainer approval (scope, P1–P3) | scope.md |
| 2026-11-03T18:30Z | 2+3 | pending | G2+G3 waiting for maintainer approval | requirements.md, risk.md, design.md, tasks.md |
| 2026-11-03T18:30Z | 1 | maintainer | G1 approved (scope with the proposed decisions) | scope.md |
| 2026-11-03T18:30Z | 2+3 | maintainer | G2+G3 approved (Class A, one approval) together with the other TT-016 slices | requirements.md, risk.md, design.md, tasks.md |
| 2026-11-03T23:00Z | 4 | claude (claude-opus-5-5) | Tasks 1 to 5 built test-first, one commit each except 1+2 (accb247 tasks 1–2, 163da3c, c35dd3e, 9277c4e); docs 58c5fa5. Deviations: tasks 1 and 2 in one commit (the drill test needed the rows); two drill kinds beyond the design, `in_progress` (the table's WIP number, no existing kind matched P3) and `parents` (the card's parent count); `board_rows` runs one small query for the board list (boards in order, including boards with no tasks), no extra context load; the frontend sends a per-pick `board` that overrides the page filter. Two existing e2e tests adjusted: the bar-click test scrolls its chart into view (the table pushes it lower), and the Flow review-column test waits for the new numbers (flaky 1 in 4 before, unrelated to TT-020). Export: TT-022 is not on this branch; once it is on main, the board table and the subtask card need export `kind`s and entries in Overview's `exports` | backend/, frontend/, e2e/ |
| 2026-11-03T23:00Z | 5 | claude (claude-opus-5-5) | Verification: pytest 292 passed (4 new), Playwright 99/99 twice (2 new tests + timing extension), ruff/format/alembic check/tsc/unit tests clean; trace check 0 gaps; matrix regenerated | verification.md, docs/samd/traceability.md |
| 2026-11-03T23:00Z | 6 | pending | G4 waiting for maintainer approval | verification.md |
- 2026-11-03: G4 approved by the maintainer ("approve ... G4 for TT-020, TT-023, TT-024, go ahead").
- 2026-11-03: merged main (v0.0.22, then v0.0.23 with TT-021) into the branch, replaying only TT-020's own diff onto main (the branch was built on an early TT-018). Overlaps merged by hand (drill kinds, schemas, tab line in CLAUDE.md, export tests). Added `in_progress`, `parents`, `subtasks_done` and `ready_to_close` to `OVERVIEW_EXPORTS` (e2e written first, seen failing; the backend export already matched the drill-down). Backend 342 passed, unit OK, tsc clean, e2e 111/111 before the TT-021 merge.
