---
title: "Activity log: TT-035"
summary: "Append-only record of the phases, gates and agent work of TT-035."
type: "spec"
status: "done"
tags: ["spec", "tt-035"]
aliases: ["TT-035"]
related: []
updated: 2026-11-06
---

# Activity log: TT-035

_Append-only. Add a row when something happens, not afterwards. Never edit or delete earlier rows; correct with a new row._

| Timestamp (UTC) | Phase | Actor | Action | Artifact |
|---|---|---|---|---|
| 2026-11-06T19:15Z | 0 | claude (claude-opus-5-5, background agent) | Ticket TT-035 started in its own worktree on branch `fix/tt-033-036-copy-ports-ci-analytics` (from main c36245d). At the maintainer's request TT-033, TT-034, TT-035 and TT-036 share this one branch and will be one PR, to save GitHub Actions minutes (TT-036 joined at 19:18Z; the branch was renamed from `fix/tt-033-034-035-copy-ports-ci` before any commit) | conversation |
| 2026-11-06T19:25Z | 0-3 | claude (claude-opus-5-5, background agent) | Spec drafted: scope with D1-D7 as proposals, 10 requirements, 5 risks, design, 8 tasks; ADR-0011 (Proposed); xdist and parallel e2e proposed out of scope (shared test database) | specs/TT-035/ |
| 2026-11-06T19:25Z | 1 | pending | G1 waiting for maintainer approval | scope.md |
| 2026-11-06T19:25Z | 2+3 | pending | G2+G3 waiting for maintainer approval (Class A) | requirements.md, risk.md, design.md, tasks.md |
| 2026-11-06T19:40Z | 1 | maintainer | G1 approved (relayed); decisions: D1-D6 as proposed (D3, D4 logged as ideas by the coordinator), check names and points 13-15 as proposed | scope.md |
| 2026-11-06T19:40Z | 2+3 | maintainer | G2+G3 approved (relayed) | requirements.md, risk.md, design.md, tasks.md |
| 2026-11-06T19:40Z | 3 | maintainer | ADR-0011 accepted (relayed) | docs/adr/0011-run-browser-tests-locally-before-push.md |
| 2026-11-06T21:10Z | 4 | claude (claude-opus-5-5, background agent) | Built test-first (1523ddd): new unittests seen failing, then green; hook run on the branch; ADR-0011; docs updated | specs/TT-035/tasks.md |
| 2026-11-06T21:10Z | 5 | claude (claude-opus-5-5, background agent) | `make check` green on c6f4553; verification.md filled (self-review); trace check run | specs/TT-035/verification.md |
| 2026-11-06T21:10Z | 6 | pending | G4 waiting for maintainer approval | verification.md |
| 2026-11-06T21:20Z | 5 | claude (claude-opus-5-5, background agent) | Docs-only push check: the hook, fed the range from 3e223f9 to the commit that adds this row (only `specs/TT-035/log.md`), plans the unit tests only; result in the next row | specs/TT-035/log.md |
| 2026-11-06T21:22Z | 5 | claude (claude-opus-5-5, background agent) | Docs-only push check result: `scripts/pre_push.py` (what `.githooks/pre-push` runs) ran only `unit` (105 OK) and exited 0 for 3e223f9..fb714cd | specs/TT-035/log.md |
| 2026-11-06T21:30Z | 6 | maintainer | G4 approved (relayed): docs, PR summary and verification; push once with --no-verify (make check green on c6f4553, later commits docs only) | verification.md |
