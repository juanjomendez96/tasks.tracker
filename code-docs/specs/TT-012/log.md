---
title: "Activity log: TT-012"
summary: "Append-only record of the phases, gates and agent work of TT-012."
type: "spec"
status: "done"
tags: ["spec", "tt-012"]
aliases: ["TT-012"]
related: []
updated: 2026-11-03
---

# Activity log: TT-012

_Append-only. Add a row when something happens, not afterwards. Never edit or delete earlier rows; correct with a new row._

| Timestamp (UTC) | Phase | Actor | Action | Artifact |
|---|---|---|---|---|
| 2026-11-03T10:05Z | 0 | claude (claude-opus-5-5) | Ticket TT-012 created in the TT backlog at the maintainer's request | tracker |
| 2026-11-03T10:25Z | 1 | maintainer | Chose option (a) for "remove from the application": disable, drop memberships, end sessions, revoke tokens; keep the row | scope.md D1 |
| 2026-11-03T10:28Z | 0 | claude (claude-opus-5-5) | Worktree `../tasks.tracker-tt-012`, branch `fix/tt-012-user-access`; `specs/TT-012/` created from the sdd templates; TT-012 moved to In Progress | specs/TT-012/ |
| 2026-11-03T10:35Z | 1-3 | claude (claude-opus-5-5) | Scope, 14 requirements, 7 risks, design and 9 tasks drafted. D2 (Remove replaces Disable in the UI, Restore), D3 (no self-removal) and D4 (refuse while sole project admin) proposed | scope.md, requirements.md, risk.md, design.md, tasks.md |
| 2026-11-03T10:35Z | 1 | pending | G1 (scope, D2 to D4) waiting for maintainer approval | scope.md |
| 2026-11-03T10:35Z | 2+3 | pending | G2+G3 (Class A, one approval) waiting for maintainer approval | requirements.md, risk.md, design.md, tasks.md |
| 2026-11-03T10:50Z | 1 | maintainer | Answered the open decisions: D2 keep both Disable and Remove, in two steps (disable, then remove); D3 no self-disable or self-removal; D4 refuse while sole project admin, as proposed | scope.md |
| 2026-11-03T10:55Z | 1-3 | claude (claude-opus-5-5) | Spec updated to the decisions: REQ-01, 03, 05, 06, 08, 09, 14 reworded; REQ-TT-012-15 (remove only after disabling) added; RISK-04 control extended; design adds derived `removed`; tasks 1 to 3 updated | scope.md, requirements.md, risk.md, design.md, tasks.md |
| 2026-11-03T11:00Z | 1 | maintainer | G1 approved (scope with D1 to D4) | scope.md |
| 2026-11-03T11:00Z | 2+3 | maintainer | G2+G3 approved (Class A, one approval): requirements, risk, design and tasks | requirements.md, risk.md, design.md, tasks.md |
| 2026-11-03T11:25Z | 4 | claude (claude-opus-5-5) | Tasks 1 to 4 built test-first in one cycle (they share users.py and schemas): 10 pytest tests seen failing for the missing behaviour, then passing; full suite 270 passed, ruff and alembic check clean. One commit for the four tasks instead of four | backend/, tasks.md |
| 2026-11-03T12:20Z | 4 | claude (claude-opus-5-5) | Tasks 5 to 8 built test-first: 7 Playwright tests seen failing (no search, panel, Access view or picker), then passing. Older tests updated for the replaced controls (users.spec row buttons, members.spec 'Person' field); the PR #12 test is superseded by user-access.spec.ts. Full e2e suite passed twice (76/76) on the tt-012 stack | frontend/, e2e/, tasks.md |
| 2026-11-03T12:40Z | 5-6 | claude (claude-opus-5-5) | Task 9: CLAUDE.md, README and docs/architecture.md updated; verification.md filled (15 tests pass); trace_check --key TT-012: 0 gaps; matrix regenerated. Other tickets keep 12 pre-existing gaps (TT-007 to TT-011 gates not yet approved) | CLAUDE.md, README.md, docs/, specs/TT-012/, docs/samd/traceability.md |
| 2026-11-03T12:40Z | 6 | pending | G4 (docs, PR summary and verification) waiting for maintainer approval before the PR is created | verification.md |
| 2026-11-03T12:55Z | 6 | maintainer | G4 approved (docs, PR summary and verification); PR may be created | verification.md |
- 2026-11-03: requirements superseded or changed by TT-026 (maintainer-approved D2 and REQ-TT-026-03/-06); notes added under them, their tests rewritten to the new rules.
