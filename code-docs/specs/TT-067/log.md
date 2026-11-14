---
title: "Activity log: TT-067"
summary: "Append-only record of the phases, gates and agent work of TT-067."
type: "spec"
status: "done"
tags: ["spec", "tt-067"]
aliases: ["TT-067"]
related: []
updated: 2026-11-07
---

# Activity log: TT-067

_Append-only. Add a row when something happens, not afterwards. Never edit or delete earlier rows; correct with a new row._

| Timestamp (UTC) | Phase | Actor | Action | Artifact |
|---|---|---|---|---|
| 2026-11-07T18:16Z | 0 | main session (on the maintainer's behalf) | Started a background agent in a worktree for TT-067 on branch `fix/tt-067-rules-save`, with the evidence (flip on board 236, Backlog → In Progress bypass) and the build list | conversation |
| 2026-11-07T18:35Z | 0-3 | claude (claude-opus-5-5, background agent) | Spec drafted: scope (D1-D9), 11 requirements, 5 risks, design, 4 tasks; no new ADR (ADR-0014 stands) | specs/TT-067/ |
| 2026-11-07T18:35Z | 1 | main session (on the maintainer's behalf) | G1 approved by the main session on the maintainer's behalf (delegation given with the request, 2026-11-07) | scope.md |
| 2026-11-07T18:35Z | 2+3 | main session (on the maintainer's behalf) | G2+G3 approved by the main session on the maintainer's behalf (delegation, 2026-11-07; Class A, one approval) | requirements.md, risk.md, design.md, tasks.md |
| 2026-11-07T18:55Z | 4 | claude (claude-opus-5-5, background agent) | Task 1: TEST-TT-067-05 and -06 seen failing (old short sentence; no route), then the diff, sentence and route; TEST-TT-067-08 passed on the old code: every server path already refuses (no broken path found); TEST-TT-056-02 updated to the new wording | backend |
| 2026-11-07T19:20Z | 4 | claude (claude-opus-5-5, background agent) | Task 2: TEST-TT-067-01 seen failing on the old editor for the right reason: with saves reaching the server 1.5 s late and board reads 0.2 s late, the refetch after the first save landed between clicks and reset the editor, so "Assignee → Review" was unticked again (the flip); a first attempt with only slow board reads did not reproduce it, because TanStack Query cancels an in-flight refetch on the next invalidation. Then the draft hook, save bar, summary dialog, leave guard, stale notice, history, meaning, shortcut and skip warning; the column-rules spec passes (8 tests); evidence `rules-unsaved`, `rules-save-summary`, `rules-history` looked at | frontend, e2e |
| 2026-11-07T19:30Z | 4 | claude (claude-opus-5-5, background agent) | Task 3: TEST-TT-067-10 (phone picker, assignee from Todo on) passes; REQ-TT-067-11 restated for Home, which lists only assigned tasks (a description rule there) | e2e, requirements.md |
| 2026-11-07T20:00Z | 5 | claude (claude-opus-5-5, background agent) | Task 4: docs (CLAUDE.md, README, docs/data-model.md); rebased on origin/main (up to date); `make check` on ab4d159: pytest 537, unit 137, ruff/alembic/tsc/build clean, Playwright 245 passed; verification and matrix | verification.md, docs/samd/traceability.md |
| 2026-11-07T20:00Z | 6 | main session (on the maintainer's behalf) | G4 approved by the main session on the maintainer's behalf (delegation given with the request, 2026-11-07); the main session looks at the screenshots before merging | verification.md |
