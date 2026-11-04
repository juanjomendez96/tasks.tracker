# Activity log: TT-031

_Append-only. Add a row when something happens, not afterwards. Never edit or delete earlier rows; correct with a new row._

| Timestamp (UTC) | Phase | Actor | Action | Artifact |
|---|---|---|---|---|
| 2026-11-04T07:05Z | 0 | claude (claude-opus-5-5, background agent) | Ticket TT-031 handed to a background agent in its own worktree; branch `fix/tt-031-board-dropdown` from `origin/main` | conversation |
| 2026-11-04T07:20Z | 0-3 | claude (claude-opus-5-5, background agent) | Spec drafted: scope with decisions D1-D6 as proposals, 6 requirements, 4 risks, design, 7 tasks; ADR-0010 (Proposed) for the new Radix dropdown package; three e2e assertions on `navigation "Boards"` listed | specs/TT-031/, docs/adr/0010-use-radix-dropdown-menu.md |
| 2026-11-04T07:20Z | 1 | pending | G1 waiting for maintainer approval | scope.md |
| 2026-11-04T07:17Z | 1 | maintainer | G1 approved (relayed); D1-D6 decided as proposed (D4: exact pin 2.2.1 or current release at least two weeks old); ADR-0010 stays Proposed | scope.md |
| 2026-11-04T07:17Z | 2+3 | maintainer | G2+G3 approved (relayed) | requirements.md, risk.md, design.md, tasks.md |
| 2026-11-04T07:20Z | 1-3 | claude (claude-opus-5-5, background agent) | Decisions recorded in scope.md and design.md | scope.md, design.md |
| 2026-11-04T07:19Z | 3 | maintainer | ADR-0010 accepted (relayed) | docs/adr/0010-use-radix-dropdown-menu.md |
