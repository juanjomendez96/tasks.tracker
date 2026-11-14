---
title: "Activity log: TT-029"
summary: "Append-only record of the phases, gates and agent work of TT-029."
type: "spec"
status: "done"
tags: ["spec", "tt-029"]
aliases: ["TT-029"]
related: []
updated: 2026-11-04
---

# Activity log: TT-029

_Append-only. Add a row when something happens, not afterwards. Never edit or delete earlier rows; correct with a new row._

| Timestamp (UTC) | Phase | Actor | Action | Artifact |
|---|---|---|---|---|
| 2026-11-03T21:45Z | 0 | maintainer | Asked for status colours on roadmap bars, with priority in a hover box | conversation |
| 2026-11-03T21:48Z | 1 | maintainer | Decided D1 (colour by column, default by position), D2 (full hover box), D3 (legend) | scope.md |
| 2026-11-03T21:50Z | 0-3 | claude (claude-opus-5-5) | Ticket TT-029; worktree `../tasks.tracker-tt-029`, branch `fix/tt-029-roadmap-status`; spec drafted (4 requirements, 1 risk, 5 tasks) | specs/TT-029/ |
| 2026-11-03T21:50Z | 1-3 | pending | G1 and G2+G3 waiting for maintainer approval | scope.md, requirements.md, risk.md, design.md, tasks.md |
| 2026-11-03T21:55Z | 0-3 | claude (claude-opus-5-5) | Maintainer added the sidebar opening on hover to this ticket; D4, REQ-TT-029-05 and task 5 added | scope.md, requirements.md, design.md, tasks.md |
| 2026-11-03T22:00Z | 1 | maintainer | G1 approved (D1-D3 as decided, D4 as proposed) | scope.md |
| 2026-11-03T22:00Z | 2+3 | maintainer | G2+G3 approved (Class A, one approval) | requirements.md, risk.md, design.md, tasks.md |
| 2026-11-03T22:10Z | 4 | claude (claude-opus-5-5) | Task 1 built test-first (backend test seen failing, then 18/18 roadmap tests pass, ruff clean); remaining tasks handed to a background agent in its own worktree at the maintainer's request | backend/, specs/TT-029/tasks.md |
| 2026-11-03T23:30Z | 4-5 | claude (claude-opus-5-5, background agent) | Tasks 2 to 6 built test-first: 4 Playwright tests seen failing, then passing; full e2e 127/127 twice; backend 371 passed; ruff and tsc clean; README and CLAUDE.md updated | frontend/, e2e/tests/roadmap-status.spec.ts, e2e/tests/sidebar.spec.ts, README.md, CLAUDE.md |
| 2026-11-03T23:30Z | 5 | claude (claude-opus-5-5, background agent) | verification.md filled (self-review); trace matrix written | specs/TT-029/verification.md |
| 2026-11-03T23:30Z | 6 | pending | G4 waiting for maintainer approval | verification.md |
| 2026-11-04T07:10Z | 6 | maintainer | G4 approved; PR may be created and merged after CI | verification.md |
