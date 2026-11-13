# Activity log: TT-071

_Append-only. Add a row when something happens, not afterwards. Never edit or delete earlier rows; correct with a new row._

| Timestamp (UTC) | Phase | Actor | Action | Artifact |
|---|---|---|---|---|
| 2026-11-13T09:00Z | 0 | claude (claude-opus-5-5, background agent) | Started TT-071 in worktree branch `fix/tt-071-images`, own stack `tt-071` (ports 6171/9071/6571/9171) | conversation |
| 2026-11-13T09:00Z | 1 | maintainer (relayed by the main session) | G1 approved: D1 volume + metadata table behind authenticated `/api/images/{id}`; D2 png, jpeg, gif, webp only, 10 MB; D3 MCP read only (URLs in `get_task`/`get_idea`), coverage reason for the upload route; D4 task and idea text and their comments, not canvas notes (approved 2026-11-13) | scope.md |
| 2026-11-13T09:40Z | 2-3 | claude (claude-opus-5-5, background agent) | Spec drafted: scope (D1-D10), 15 requirements, 10 risks, design, 4 tasks; ADR-0016 (storage), ADR-0017 (Pillow) Proposed | specs/TT-071/, docs/adr/0016-*, docs/adr/0017-* |
