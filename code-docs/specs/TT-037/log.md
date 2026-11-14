---
title: "Activity log: TT-037"
summary: "Append-only record of the phases, gates and agent work of TT-037."
type: "spec"
status: "done"
tags: ["spec", "tt-037"]
aliases: ["TT-037"]
related: []
updated: 2026-11-06
---

# Activity log: TT-037

_Append-only. Add a row when something happens, not afterwards. Never edit or delete earlier rows; correct with a new row._

| Timestamp (UTC) | Phase | Actor | Action | Artifact |
|---|---|---|---|---|
| 2026-11-06T21:40Z | 0 | claude (claude-opus-5-5, background agent) | Ticket TT-037 joins branch `fix/tt-033-036-copy-ports-ci-analytics` and PR #34 (TT-033 to TT-036) at the maintainer's request | conversation |
| 2026-11-06T21:45Z | 0 | claude (claude-opus-5-5, background agent) | Reproduced on stack `tt-033-035` (1440 × 900): blank band of 377 px (Quarters, 3 months), 161 px (Quarters, 6 months), 46 px (Months, 3 months); screenshot `e2e/evidence/roadmap-quarter-before.png` (git-ignored). Cause: `layoutFor` width = days × fixed `PX_PER_DAY`, not tied to the box (`model.ts:78-83`) | scope.md |
| 2026-11-06T21:50Z | 0-3 | claude (claude-opus-5-5, background agent) | Spec drafted: scope with problem report and D1 as a proposal, 4 requirements, 3 risks, design, 4 tasks | specs/TT-037/ |
| 2026-11-06T21:50Z | 1 | pending | G1 waiting for maintainer approval | scope.md |
| 2026-11-06T21:50Z | 2+3 | pending | G2+G3 waiting for maintainer approval (Class A) | requirements.md, risk.md, design.md, tasks.md |
| 2026-11-06T22:05Z | 1 | maintainer | G1 approved (relayed); D1 = (a) stretch the scale | scope.md |
| 2026-11-06T22:05Z | 2+3 | maintainer | G2+G3 approved (relayed) | requirements.md, risk.md, design.md, tasks.md |
| 2026-11-06T22:30Z | 4 | claude (claude-opus-5-5, background agent) | Tasks 1-4 built test-first (047b078): 4 Playwright tests seen failing on the blank band, then green; evidence roadmap-quarter-filled looked at; before PNG deleted; CLAUDE.md roadmap line | specs/TT-037/tasks.md |
| 2026-11-06T22:30Z | 5 | claude (claude-opus-5-5, background agent) | `make check` green on 047b078 (pytest 430, unittest 105, Playwright 145); verification.md filled (self-review); trace check clean; matrix regenerated | specs/TT-037/verification.md, docs/samd/traceability.md |
| 2026-11-06T22:30Z | 6 | pending | G4 waiting for maintainer approval | verification.md |
| 2026-11-06T22:30Z | 6 | maintainer | G4 approved (relayed); pushed once with --no-verify (make check green on 047b078) | verification.md |
