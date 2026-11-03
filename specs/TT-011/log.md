# Activity log: TT-011

_Append-only. Add a row when something happens, not afterwards. Never edit or delete earlier rows; correct with a new row._

| Timestamp (UTC) | Phase | Actor | Action | Artifact |
|---|---|---|---|---|
| 2026-11-02T22:08Z | 0 | claude (claude-haiku-5-5) | Intake: ticket TT-011 read from the tracker; `specs/TT-011/` created from the sdd templates; project is Class A (config.md) | specs/TT-011/ |
| 2026-11-02T22:10Z | 1 | claude (claude-haiku-5-5) | Scope drafted. Five open decisions from the ticket adopted as their proposals, pending maintainer confirmation at review: D1 absolute positioning in a pannable and zoomable area with dnd-kit, no new dependency; D2 comments generalised with an optional `note_id`, exactly one target, check constraint, recorded in ADR-0003; D3 every project member sees the canvas; D4 last move wins; D5 one canvas per project | scope.md |
| 2026-11-02T22:10Z | 1 | claude (claude-haiku-5-5) | Two further choices made by the spec, pending maintainer confirmation: deleting a group keeps its notes (REQ-TT-011-09); non-members get 404 and members without the right role get 403 | scope.md, design.md, requirements.md |
| 2026-11-02T22:11Z | 1 | claude (claude-haiku-5-5) | Assumption A-1 recorded: MCP calls run as identity `claude`, which TT-007 gives the editor role on each project. To confirm at G1 | scope.md |
| 2026-11-02T22:14Z | 2 | claude (claude-haiku-5-5) | Requirements drafted: 32 requirements, every acceptance criterion of the ticket covered. Risks drafted: 13 risks, each with a control or an accepted reason. Drafted directly by the spec author; the requirements-analyst and risk-analyst agents were not used | requirements.md, risk.md |
| 2026-11-02T22:17Z | 3 | claude (claude-haiku-5-5) | Design and tasks drafted: tables, comments change, `app/services/canvas.py`, endpoints, SSE events, MCP tools, frontend `features/canvas` and Canvas tab, migration plan. ADR needed: ADR-0003 "Comments attach to a task or a note" (Proposed, not yet written to `docs/adr/`). Tasks: 13, test plan: 33 tests | design.md, tasks.md |
| 2026-11-02T22:17Z | 1 | pending | G1 (scope) waiting for maintainer approval, including decisions D1 to D5 and the two further choices above | scope.md |
| 2026-11-02T22:17Z | 2+3 | pending | G2 and G3 (Class A: one approval) waiting for maintainer approval of requirements, risk, design, tasks and ADR-0003 | requirements.md, risk.md, design.md, tasks.md |
