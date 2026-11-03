# Activity log: TT-025

_Append-only. Add a row when something happens, not afterwards. Never edit or delete earlier rows; correct with a new row._

| Timestamp (UTC) | Phase | Actor | Action | Artifact |
|---|---|---|---|---|
| 2026-11-03T19:00Z | 0 | claude (claude-opus-5-5) | Ticket TT-025 created at the maintainer's request, with the causes found (MCP token rejected since v0.0.7, web id stored instead of the Claude Code id, capture relying on the model) | tracker |
| 2026-11-03T19:10Z | 1 | maintainer | Decisions D1 to D7 taken (hooks + MCP, Claude Code UUID, links to the latest open session of the same person, paths only, no backfill, same token, 12 h) | scope.md |
| 2026-11-03T19:20Z | 0-3 | claude (claude-opus-5-5) | Worktree `../tasks.tracker-tt-025`, branch `fix/tt-025-claude-sessions`; spec drafted (15 requirements, 4 risks, 9 tasks); S1 to S3 proposed; ADR-0009 drafted (Proposed); migration needed | specs/TT-025/, docs/adr/0009 |
| 2026-11-03T19:20Z | 1-3 | pending | G1 and G2+G3 waiting for maintainer approval | scope.md, requirements.md, risk.md, design.md, tasks.md |
| 2026-11-03T20:10Z | 1 | maintainer | G1 approved (scope with D1 to D7 and S1 to S4) | scope.md |
| 2026-11-03T20:10Z | 2+3 | maintainer | G2+G3 approved (Class A, one approval); ADR-0009 may be set to Accepted | requirements.md, risk.md, design.md, tasks.md, docs/adr/0009 |
