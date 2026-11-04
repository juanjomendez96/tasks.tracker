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
