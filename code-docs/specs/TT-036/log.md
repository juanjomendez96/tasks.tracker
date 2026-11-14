---
title: "Activity log: TT-036"
summary: "Append-only record of the phases, gates and agent work of TT-036."
type: "spec"
status: "done"
tags: ["spec", "tt-036"]
aliases: ["TT-036"]
related: []
updated: 2026-11-06
---

# Activity log: TT-036

_Append-only. Add a row when something happens, not afterwards. Never edit or delete earlier rows; correct with a new row._

| Timestamp (UTC) | Phase | Actor | Action | Artifact |
|---|---|---|---|---|
| 2026-11-06T19:15Z | 0 | claude (claude-opus-5-5, background agent) | Ticket TT-036 started in its own worktree on branch `fix/tt-033-036-copy-ports-ci-analytics` (from main c36245d). At the maintainer's request TT-033, TT-034, TT-035 and TT-036 share this one branch and will be one PR, to save GitHub Actions minutes (TT-036 joined at 19:18Z; the branch was renamed from `fix/tt-033-034-035-copy-ports-ci` before any commit) | conversation |
| 2026-11-06T19:25Z | 0-3 | claude (claude-opus-5-5, background agent) | Spec drafted: scope with problem report and D1-D3 as proposals (D1: Analytics today answers 403, not 404, to non-admin members), 4 requirements, 3 risks, design, 5 tasks | specs/TT-036/ |
| 2026-11-06T19:25Z | 1 | pending | G1 waiting for maintainer approval | scope.md |
| 2026-11-06T19:25Z | 2+3 | pending | G2+G3 waiting for maintainer approval (Class A) | requirements.md, risk.md, design.md, tasks.md |
| 2026-11-06T19:40Z | 1 | maintainer | G1 approved (relayed); decisions: D2 as proposed; D1 changed to '404 for all Analytics': a project member below admin (and an application admin who is only an editor) gets 404 on every analytics endpoint and MCP tool, inside the analytics and people services only; permissions.authorize unchanged | scope.md |
| 2026-11-06T19:40Z | 2+3 | maintainer | G2+G3 approved (relayed) with the D1 change above; the spec is amended before the build | requirements.md, risk.md, design.md, tasks.md |
| 2026-11-06T19:45Z | 1-3 | claude (claude-opus-5-5, background agent) | Spec amended for the approved D1 (c) "404 for all Analytics" before the build: scope (decisions, in/out of scope), REQ-TT-036-01 and 04 reworded, REQ-TT-036-05 added, RISK-TT-036-04 added, design (`admin_or_404` helper in `analytics.py`, used by `_context`, people and reports; `permissions.authorize` unchanged), tasks 1-6 | scope.md, requirements.md, risk.md, design.md, tasks.md |
| 2026-11-06T21:10Z | 4 | claude (claude-opus-5-5, background agent) | Built test-first (a693ece, c6f4553): 24 pytest and 2 Playwright tests seen failing, then green; docs updated | specs/TT-036/tasks.md |
| 2026-11-06T21:10Z | 5 | claude (claude-opus-5-5, background agent) | `make check` green on c6f4553; verification.md filled (self-review); trace check run | specs/TT-036/verification.md |
| 2026-11-06T21:10Z | 6 | pending | G4 waiting for maintainer approval | verification.md |
| 2026-11-06T21:30Z | 6 | maintainer | G4 approved (relayed): docs, PR summary and verification; push once with --no-verify (make check green on c6f4553, later commits docs only) | verification.md |
