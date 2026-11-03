# Activity log: TT-021

_Append-only. Add a row when something happens, not afterwards. Never edit or delete earlier rows; correct with a new row._

| Timestamp (UTC) | Phase | Actor | Action | Artifact |
|---|---|---|---|---|
| 2026-11-03T17:30Z | 0 | claude (claude-opus-5-5) | Intake: TT-021 is slice e (forecasting) of TT-016, with the decisions D1 to D10 recorded there; milestone v1.0.0; worktree `../tasks.tracker-tt-021`, branch `fix/tt-021-forecasting` | specs/TT-021/ |
| 2026-11-03T17:45Z | 1-3 | claude (claude-opus-5-5) | Spec drafted: 11 requirements, 4 risks, 7 tasks; proposals F1 (42-day history), F2 (milestone forecasts use the whole project), F3 (seed per project, day and target), F4 (10,000 runs within a cost bound); depends on TT-017 for the Dates tab and milestone rows | scope.md, requirements.md, risk.md, design.md, tasks.md |
| 2026-11-03T17:45Z | 1 | pending | G1 (scope with F1 to F4) waiting for maintainer approval | scope.md |
| 2026-11-03T17:45Z | 2+3 | pending | G2+G3 waiting for maintainer approval | requirements.md, risk.md, design.md, tasks.md |
| 2026-11-03T18:30Z | 1 | maintainer | G1 approved (scope with the proposed decisions) | scope.md |
| 2026-11-03T18:30Z | 2+3 | maintainer | G2+G3 approved (Class A, one approval) together with the other TT-016 slices | requirements.md, risk.md, design.md, tasks.md |
