# Activity log: TT-059

_Append-only. Add a row when something happens, not afterwards. Never edit or delete earlier rows; correct with a new row._

| Timestamp (UTC) | Phase | Actor | Action | Artifact |
|---|---|---|---|---|
| 2026-11-07T15:40Z | 0 | claude (claude-opus-5-5, background agent) | Started TT-059 in worktree branch `fix/tt-059-mentions-notifications`, own stack `tt-059` (ports 6673/9500/6932/9580). Decisions D1-D5, G1a, G1b taken by the main session for the maintainer | conversation |
| 2026-11-07T15:55Z | 0-3 | claude (claude-opus-5-5, background agent) | Spec drafted: scope (D1-D11), 13 requirements, 5 risks, design, 4 tasks; ADR-0015 | specs/TT-059/, docs/adr/0015-notifications-one-table-per-user-events.md |
| 2026-11-07T15:55Z | 1 | main session (on the maintainer's behalf) | G1 approved by the main session on the maintainer's behalf (delegation, 2026-11-07) | scope.md |
| 2026-11-07T15:55Z | 2+3 | main session (on the maintainer's behalf) | G2+G3 approved by the main session on the maintainer's behalf (delegation, 2026-11-07; Class A, one approval); ADR-0015 Accepted | requirements.md, risk.md, design.md, tasks.md |
