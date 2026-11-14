---
title: "Activity log: TT-028"
summary: "Append-only record of the phases, gates and agent work of TT-028."
type: "spec"
status: "done"
tags: ["spec", "tt-028"]
aliases: ["TT-028"]
related: []
updated: 2026-11-03
---

# Activity log: TT-028

_Append-only. Add a row when something happens, not afterwards. Never edit or delete earlier rows; correct with a new row._

| Timestamp (UTC) | Phase | Actor | Action | Artifact |
|---|---|---|---|---|
| 2026-11-03T21:05Z | 0 | claude (claude-opus-5-5) | Ticket TT-028 created from the maintainer's report on the Clinical Suite roadmap | tracker |
| 2026-11-03T21:15Z | 1 | maintainer | Asked to finish the roadmap task (TT-028) | tracker |
| 2026-11-03T21:20Z | 0-3 | claude (claude-opus-5-5) | Worktree `../tasks.tracker-tt-028`, branch `fix/tt-028-roadmap-days`; spec drafted (3 requirements, 2 risks, 4 tasks); D1-D3 proposed | specs/TT-028/ |
| 2026-11-03T21:20Z | 1-3 | pending | G1 and G2+G3 waiting for maintainer approval | scope.md, requirements.md, risk.md, design.md, tasks.md |
| 2026-11-03T21:25Z | 1 | maintainer | G1 approved (scope with D1 40 px per day, D2 labels, D3 Months default) | scope.md |
| 2026-11-03T21:25Z | 2+3 | maintainer | G2+G3 approved (Class A, one approval) | requirements.md, risk.md, design.md, tasks.md |
| 2026-11-03T21:50Z | 4-5 | claude (claude-opus-5-5) | Tasks 1 to 4 built test-first: 3 Playwright tests seen failing, then passing; full e2e 123/123 twice; tsc clean; README and CLAUDE.md updated | frontend/, e2e/tests/roadmap-days.spec.ts, README.md, CLAUDE.md |
| 2026-11-03T21:50Z | 6 | pending | G4 waiting for maintainer approval | verification.md |
| 2026-11-03T22:00Z | 6 | maintainer | G4 approved; PR may be created and merged after CI | verification.md |
