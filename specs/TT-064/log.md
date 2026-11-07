# Activity log: TT-064

_Append-only. Add a row when something happens, not afterwards. Never edit or delete earlier rows; correct with a new row._

| Timestamp (UTC) | Phase | Actor | Action | Artifact |
|---|---|---|---|---|
| 2026-11-07T17:00Z | 0 | claude (claude-opus-5-5, background agent) | Started TT-064 in worktree branch `fix/tt-064-home`, own stack `tt-064` (ports 6873/9700/7132/9780). Decisions D1-D5 taken by the maintainer (task TT-064) | conversation |
| 2026-11-07T17:15Z | 0-3 | claude (claude-opus-5-5, background agent) | Spec drafted: scope (D1-D16; storage of the last visit decided as a `last_seen` map in `users.preferences`, no migration), 14 requirements, 5 risks, design, 3 tasks; no ADR | specs/TT-064/ |
| 2026-11-07T17:15Z | 1 | main session (on the maintainer's behalf) | G1 approved by the main session on the maintainer's behalf (delegation, 2026-11-07) | scope.md |
| 2026-11-07T17:15Z | 2+3 | main session (on the maintainer's behalf) | G2+G3 approved by the main session on the maintainer's behalf (delegation, 2026-11-07; Class A, one approval) | requirements.md, risk.md, design.md, tasks.md |
