---
title: "Activity log: TT-015"
summary: "Append-only record of the phases, gates and agent work of TT-015."
type: "spec"
status: "done"
tags: ["spec", "tt-015"]
aliases: ["TT-015"]
related: []
updated: 2026-11-03
---

# Activity log: TT-015

_Append-only. Add a row when something happens, not afterwards. Never edit or delete earlier rows; correct with a new row._

| Timestamp (UTC) | Phase | Actor | Action | Artifact |
|---|---|---|---|---|
| 2026-11-03T12:25Z | 0 | claude (claude-opus-5-5) | Bug found while CI failed on PR #14; cause traced to the URL-param setter of the roadmap; ticket TT-015 created | tracker |
| 2026-11-03T16:00Z | 1 | maintainer | Asked to start the next backlog task (TT-015) | tracker |
| 2026-11-03T16:05Z | 0-3 | claude (claude-opus-5-5) | Worktree `../tasks.tracker-tt-015`, branch `fix/tt-015-roadmap-filter-race`; same pattern found in Analytics and Ideas; spec drafted (2 requirements, 1 risk, 3 tasks); D1 proposed | specs/TT-015/ |
| 2026-11-03T16:05Z | 1-3 | pending | G1 and G2+G3 waiting for maintainer approval | scope.md, requirements.md, risk.md, design.md, tasks.md |
| 2026-11-03T16:10Z | 1 | maintainer | G1 approved (scope with D1: fix Roadmap, Analytics and Ideas) | scope.md |
| 2026-11-03T16:10Z | 2+3 | maintainer | G2+G3 approved (Class A, one approval) | requirements.md, risk.md, design.md, tasks.md |
| 2026-11-03T16:45Z | 4-5 | claude (claude-opus-5-5) | Tasks 1 to 3 built test-first: 3 regression tests seen failing on the bug, then passing; roadmap URL test 10/10 repeats; full e2e 92/92 twice; tsc clean; CLAUDE.md convention added. Also on this branch at the maintainer's request: the graphviz-diagrams skill from make skills-sync (separate commit, not part of TT-015's requirements) | frontend/, e2e/tests/url-filters.spec.ts, CLAUDE.md, .agents/skills/graphviz-diagrams |
| 2026-11-03T16:45Z | 6 | pending | G4 waiting for maintainer approval | verification.md |
| 2026-11-03T16:55Z | 5 | claude (claude-opus-5-5) | TEST-TT-015-02 added as its own test (trace check needed an id); it guards existing behaviour, so it passed from the start (noted in verification.md) | e2e/tests/url-filters.spec.ts, verification.md |
| 2026-11-03T17:05Z | 6 | maintainer | G4 approved (docs, PR summary and verification); PR may be created | verification.md |
