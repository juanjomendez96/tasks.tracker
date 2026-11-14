---
title: "Activity log: TT-017"
summary: "Append-only record of the phases, gates and agent work of TT-017."
type: "spec"
status: "done"
tags: ["spec", "tt-017"]
aliases: ["TT-017"]
related: []
updated: 2026-11-03
---

# Activity log: TT-017

_Append-only. Add a row when something happens, not afterwards. Never edit or delete earlier rows; correct with a new row._

| Timestamp (UTC) | Phase | Actor | Action | Artifact |
|---|---|---|---|---|
| 2026-11-03T18:00Z | 0 | claude (claude-opus-5-5) | Intake: slice a of TT-016 (decisions D1–D10 recorded there); worktree `../tasks.tracker-tt-017`, branch `fix/tt-017-analytics-completed-dates` | tracker |
| 2026-11-03T18:20Z | 1-3 | claude (claude-opus-5-5) | Spec drafted: 14 requirements, 3 risks, 9 tasks; owns the Analytics tab infrastructure; P1–P3 proposed | specs/TT-017/ |
| 2026-11-03T18:20Z | 1 | pending | G1 waiting for maintainer approval (scope, P1–P3) | scope.md |
| 2026-11-03T18:20Z | 2+3 | pending | G2+G3 waiting for maintainer approval | requirements.md, risk.md, design.md, tasks.md |
| 2026-11-03T18:30Z | 1 | maintainer | G1 approved (scope with the proposed decisions) | scope.md |
| 2026-11-03T18:30Z | 2+3 | maintainer | G2+G3 approved (Class A, one approval) together with the other TT-016 slices | requirements.md, risk.md, design.md, tasks.md |
| 2026-11-03T20:10Z | 4 | claude (claude-opus-5-5) | Tasks 1 to 8 built test-first, one commit each (c763c56, 98e2f22, 2fae037, 95997ea, ec1519c, 42b57aa): 8 pytest and 2 Playwright tests seen failing on the missing behaviour, then passing; Dates-tab timing added to the TT-009 test | backend/, frontend/src/features/analytics, e2e/tests |
| 2026-11-03T20:10Z | 4 | claude (claude-opus-5-5) | Deviation: the new Overview charts are placed after the TT-009 charts, not before (placing them first moved the Throughput chart below the fold and broke a TT-009 click test); the Dates tab uses tiles and a table only, no charts, to stay fast | Charts.tsx, DatesTab.tsx |
| 2026-11-03T20:10Z | 5 | claude (claude-opus-5-5) | Verification: pytest 278 passed; ruff, format, alembic check, tsc clean; unit tests OK; Playwright 95/95 twice on the tt-017 stack; trace_check --key TT-017 0 gaps; matrix regenerated. README and CLAUDE.md updated (task 9) | verification.md, README.md, CLAUDE.md |
| 2026-11-03T20:10Z | 6 | pending | G4 waiting for maintainer approval | verification.md |
| 2026-11-03T20:10Z | 6 | maintainer | G4 approved (docs, PR summary and verification); PR may be created | verification.md |
