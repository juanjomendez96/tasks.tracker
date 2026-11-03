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
