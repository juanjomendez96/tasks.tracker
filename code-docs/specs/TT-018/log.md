---
title: "Activity log: TT-018"
summary: "Append-only record of the phases, gates and agent work of TT-018."
type: "spec"
status: "done"
tags: ["spec", "tt-018"]
aliases: ["TT-018"]
related: []
updated: 2026-11-03
---

# Activity log: TT-018

_Append-only. Add a row when something happens, not afterwards. Never edit or delete earlier rows; correct with a new row._

| Timestamp (UTC) | Phase | Actor | Action | Artifact |
|---|---|---|---|---|
| 2026-11-03T18:00Z | 0 | claude (claude-opus-5-5) | Intake: TT-018 (slice b of TT-016, v1.0.0, 2026-11-04 to 2026-11-05) read from the tracker; worktree `../tasks.tracker-tt-018`, branch `fix/tt-018-flow-analytics` | specs/TT-018/ |
| 2026-11-03T18:10Z | 1-3 | claude (claude-opus-5-5) | Spec drafted: 11 requirements, 4 risks, 8 tasks, 13 tests; B1 (total per task), B2 (sample = done in period, plus waiting now), B3 (daily/weekly points) proposed; depends on TT-017 for the tabs | scope.md, requirements.md, risk.md, design.md, tasks.md |
| 2026-11-03T18:10Z | 1 | pending | G1 waiting for maintainer approval (scope, B1 to B3) | scope.md |
| 2026-11-03T18:10Z | 2+3 | pending | G2+G3 waiting for maintainer approval | requirements.md, risk.md, design.md, tasks.md |
| 2026-11-03T18:30Z | 1 | maintainer | G1 approved (scope with the proposed decisions) | scope.md |
| 2026-11-03T18:30Z | 2+3 | maintainer | G2+G3 approved (Class A, one approval) together with the other TT-016 slices | requirements.md, risk.md, design.md, tasks.md |
| 2026-11-03T21:10Z | 4 | claude (claude-opus-5-5) | Tasks 1 to 5 built test-first, one commit each (2b567fc, cd14974, fa52be6, 8ee5982, e93f311). Deviations: the flow endpoint came with task 1 (the tests of tasks 1–4 need it), so TEST-TT-018-10 passed from the start; the timing check (task 5) moved to the UI commit because it needs the Flow tab | backend/ |
| 2026-11-03T21:10Z | 4 | claude (claude-opus-5-5) | Tasks 6 and 7 in one commit (81c9310, one new file FlowTab.tsx). Design deviations: time in each column is a table with a CSS bar per column and buttons (accessible, every count clickable) instead of an ECharts bar chart; ScatterPoint gained board_slug so a dot opens its task; TabProps gained project and filters; DrillRow.days is now a float | frontend/, e2e/ |
| 2026-11-03T21:10Z | 5 | claude (claude-opus-5-5) | Verification: pytest 288 passed (10 new), Playwright 97/97 twice (2 new tests + timing extension), ruff/format/alembic check/tsc/unit tests clean; trace check 0 gaps; matrix regenerated | verification.md, docs/samd/traceability.md |
| 2026-11-03T21:10Z | 6 | pending | G4 waiting for maintainer approval | verification.md |
| 2026-11-03T21:20Z | 6 | maintainer | G4 approved (docs, PR summary and verification); PR may be created and merged | verification.md |
- 2026-11-03: merged main (v0.0.18, TT-022 export) into the branch. Squash duplicates of TT-017 resolved to main; real overlaps merged by hand (`drill()` returns `(ctx, items)` and takes `review`; CLAUDE.md). Added the Flow tab's exports (`FLOW_EXPORTS`: reviewed with the picked `review`, sent back, age buckets) and `review` through `export.csv` (test written first, seen failing). The Flow review test now waits for the new numbers (fix from TT-020; it failed 1 run in 4). Backend 296 passed, unit 35 OK, tsc clean, e2e 100/101 with the flaky one fixed, then 24/24 on the Flow and export specs repeated 4 times.
