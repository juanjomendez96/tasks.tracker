---
title: "Activity log: TT-032"
summary: "Append-only record of the phases, gates and agent work of TT-032."
type: "spec"
status: "done"
tags: ["spec", "tt-032"]
aliases: ["TT-032"]
related: []
updated: 2026-11-04
---

# Activity log: TT-032

_Append-only. Add a row when something happens, not afterwards. Never edit or delete earlier rows; correct with a new row._

| Timestamp (UTC) | Phase | Actor | Action | Artifact |
|---|---|---|---|---|
| 2026-11-04T07:30Z | 0 | claude (claude-opus-5-5, background agent) | Intake: TT-032, bug fix in test code (Backend API, Class A, security-relevant); branch `fix/tt-032-route-login-test` from `origin/main` (fece568) in its own worktree | specs/TT-032/ |
| 2026-11-04T07:40Z | 1 | claude (claude-opus-5-5, background agent) | Investigated in an own image `tt-032-api` (import only, no network, no database, no `.env`): FastAPI 0.162.0 keeps included routers as `_IncludedRouter`; old loop finds 0 `/api` routes; `iter_route_contexts` finds 116 operations = OpenAPI; no real route without a login; a temporary open route (throwaway script) is reported | scope.md, risk.md |
| 2026-11-04T07:50Z | 1-3 | claude (claude-opus-5-5, background agent) | Spec drafted: 4 requirements, 3 risks, design, 4 tasks; decisions D1-D4 proposed for G1 | scope.md, requirements.md, risk.md, design.md, tasks.md |
| 2026-11-04T07:50Z | 1 | pending | G1 waiting for maintainer approval | scope.md |
| 2026-11-04T08:10Z | 1 | maintainer | G1 approved (relayed); decisions D1 A, D2 a, D3 ii, D4 x; FastAPI not pinned in this change | scope.md |
| 2026-11-04T08:10Z | 2+3 | maintainer | G2+G3 approved (relayed) | requirements.md, risk.md, design.md, tasks.md |
| 2026-11-04T08:20Z | 4 | claude (claude-opus-5-5, background agent) | Tasks 1-3 red: guard reports 116 unchecked operations, negative test sees no routes (f8d5eac) | backend/tests/test_permissions.py |
| 2026-11-04T08:30Z | 4 | claude (claude-opus-5-5, background agent) | Tasks 1-3 green with `iter_route_contexts` (1b536e0); a temporary stale entry and a temporary open route each failed the test, then reverted | backend/tests/test_permissions.py |
| 2026-11-04T08:35Z | 5-6 | claude (claude-opus-5-5, background agent) | Task 4: full suite 372 passed, ruff clean, stdlib tests OK; CLAUDE.md and docs/architecture.md updated; verification.md filled; trace matrix written | verification.md, CLAUDE.md, docs/architecture.md, docs/samd/traceability.md |
| 2026-11-04T08:35Z | 6 | pending | G4 waiting for maintainer approval | verification.md |
| 2026-11-04T08:00Z | 6 | maintainer | G4 approved; PR may be created and merged after CI | verification.md |
