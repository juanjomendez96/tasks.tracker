# Activity log: TT-022

_Append-only. Add a row when something happens, not afterwards. Never edit or delete earlier rows; correct with a new row._

| Timestamp (UTC) | Phase | Actor | Action | Artifact |
|---|---|---|---|---|
| 2026-11-03T17:40Z | 0 | claude (claude-opus-5-5) | Intake: TT-022 is slice f of TT-016 (export CSV + PDF), milestone v1.0.0, decisions D1-D10 of TT-016 apply (D6: browser print to PDF only) | tracker |
| 2026-11-03T17:50Z | 0-3 | claude (claude-opus-5-5) | Worktree `../tasks.tracker-tt-022`, branch `fix/tt-022-analytics-export`; spec drafted (8 requirements, 3 risks, 5 tasks); E1 (CSV built by the API), E2 (formula prefix), E3 (UTF-8 BOM, CRLF, ISO dates) proposed | specs/TT-022/ |
| 2026-11-03T17:50Z | 1-3 | pending | G1 and G2+G3 waiting for maintainer approval | scope.md, requirements.md, risk.md, design.md, tasks.md |
| 2026-11-03T18:30Z | 1 | maintainer | G1 approved (scope with the proposed decisions) | scope.md |
| 2026-11-03T18:30Z | 2+3 | maintainer | G2+G3 approved (Class A, one approval) together with the other TT-016 slices | requirements.md, risk.md, design.md, tasks.md |
