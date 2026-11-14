---
title: "Activity log: TT-019"
summary: "Append-only record of the phases, gates and agent work of TT-019."
type: "spec"
status: "done"
tags: ["spec", "tt-019"]
aliases: ["TT-019"]
related: []
updated: 2026-11-03
---

# Activity log: TT-019

_Append-only. Add a row when something happens, not afterwards. Never edit or delete earlier rows; correct with a new row._

| Timestamp (UTC) | Phase | Actor | Action | Artifact |
|---|---|---|---|---|
| 2026-11-03T18:00Z | 0 | claude (claude-opus-5-5) | Intake: TT-019 (slice c of TT-016, v1.0.0, 2026-11-04) read from the tracker; worktree `../tasks.tracker-tt-019`, branch `fix/tt-019-blocked-analytics` | specs/TT-019/ |
| 2026-11-03T18:20Z | 1-3 | claude (claude-opus-5-5) | Spec drafted: 8 requirements, 4 risks, 6 tasks, 9 tests; C1 (blocked = open blocker + link), C2 (filters apply to the blocked task), C3 (sample = done in period), C4 (unlinked rows end the pair's interval) proposed; depends on TT-017 for the tabs | scope.md, requirements.md, risk.md, design.md, tasks.md |
| 2026-11-03T18:20Z | 1 | pending | G1 waiting for maintainer approval (scope, C1 to C4) | scope.md |
| 2026-11-03T18:20Z | 2+3 | pending | G2+G3 waiting for maintainer approval | requirements.md, risk.md, design.md, tasks.md |
| 2026-11-03T18:30Z | 1 | maintainer | G1 approved (scope with the proposed decisions) | scope.md |
| 2026-11-03T18:30Z | 2+3 | maintainer | G2+G3 approved (Class A, one approval) together with the other TT-016 slices | requirements.md, risk.md, design.md, tasks.md |
| 2026-11-03T20:10Z | 4 | claude (claude-opus-5-5) | Tasks 1 to 3 and the endpoint and role checks of task 4 built test-first in one cycle and one commit (595a07f): they share the replay in `services/analytics.py`; 8 pytest tests seen failing, then passing | backend/, tasks.md |
| 2026-11-03T20:10Z | 4 | claude (claude-opus-5-5) | Clarifications while building: (1) "ever blocked" and the `blocked_time` drill use the exact blocked duration (> 0 s), while days are shown rounded to one decimal, so a short block still counts; (2) `DrillRow.blocked_days` is a new optional field instead of reusing the integer `days` (TT-017 uses it for whole days); (3) a top blockers row opens the blocker's task dialog directly (REQ-05 "a row shall open the blocker"); the "Blocking now" tile opens the full `top_blockers` list; (4) the tab reads board and tag from the URL, as the page does | services/analytics.py, schemas.py, BlockersTab.tsx |
| 2026-11-03T20:15Z | 4 | claude (claude-opus-5-5) | Task 5 (Blockers tab) and the timing part of task 4 built test-first (3506113): browser test seen failing (no tab), then passing; timing extended in the shared analytics timing test | frontend/, e2e/ |
| 2026-11-03T20:40Z | 5 | claude (claude-opus-5-5) | Verification: pytest 286 passed; full e2e 96/96 twice; tsc, ruff, alembic check clean; README and CLAUDE.md updated (task 6); verification.md filled | verification.md |
| 2026-11-03T20:40Z | 6 | pending | G4 waiting for maintainer approval | verification.md |
| 2026-11-03T21:20Z | 6 | maintainer | G4 approved (docs, PR summary and verification); PR may be created and merged | verification.md |
- 2026-11-03: merged main (v0.0.19: TT-017, TT-022 export, TT-018 Flow) into the branch. Squash duplicates resolved to main; overlaps with TT-018 merged by hand (drill kinds, `Item`/`DrillRow` fields, tabs, hooks, types, CLAUDE.md, README, timing test). Added the Blockers tab's exports (`BLOCKERS_EXPORTS`: blocked_time, top_blockers; blocked_week needs a week and stays a drill-down) and the CSV days column now carries `blocked_days` (test written first, seen failing). `DrillRow.blocked_days` is optional in the frontend types (Flow builds rows without it). Backend 305 passed, unit OK, tsc clean, e2e 103/103.
