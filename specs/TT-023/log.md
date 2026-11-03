# Activity log: TT-023

_Append-only. Add a row when something happens, not afterwards. Never edit or delete earlier rows; correct with a new row._

| Timestamp (UTC) | Phase | Actor | Action | Artifact |
|---|---|---|---|---|
| 2026-11-03T17:40Z | 0 | claude (claude-opus-5-5) | Intake: TT-023 is slice g of TT-016 (scheduled reports), milestone v1.0.0; decisions D6 (print to PDF only), D7 (in-app list, optional webhook) and D10 (loop inside the api) apply | tracker |
| 2026-11-03T18:00Z | 0-3 | claude (claude-opus-5-5) | Worktree `../tasks.tracker-tt-023`, branch `fix/tt-023-scheduled-reports`; spec drafted (12 requirements, 5 risks, 9 tasks); R1-R5 proposed; ADR-0008 (Proposed) for the scheduler and report tables; depends on TT-022 and TT-017 | specs/TT-023/, docs/adr/0008-run-scheduled-reports-inside-the-api.md |
| 2026-11-03T18:00Z | 1-3 | pending | G1 and G2+G3 waiting for maintainer approval | scope.md, requirements.md, risk.md, design.md, tasks.md |
| 2026-11-03T18:30Z | 1 | maintainer | G1 approved (scope with the proposed decisions) | scope.md |
| 2026-11-03T18:30Z | 2+3 | maintainer | G2+G3 approved (Class A, one approval) together with the other TT-016 slices | requirements.md, risk.md, design.md, tasks.md |
| 2026-11-03T21:30Z | 3 | claude (claude-opus-5-5) | ADR-0008 set to Accepted (G2+G3 approved by the maintainer) | docs/adr/0008-run-scheduled-reports-inside-the-api.md |
