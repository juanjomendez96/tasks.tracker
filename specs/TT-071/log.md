# Activity log: TT-071

_Append-only. Add a row when something happens, not afterwards. Never edit or delete earlier rows; correct with a new row._

| Timestamp (UTC) | Phase | Actor | Action | Artifact |
|---|---|---|---|---|
| 2026-11-13T09:00Z | 0 | claude (claude-opus-5-5, background agent) | Started TT-071 in worktree branch `fix/tt-071-images`, own stack `tt-071` (ports 6171/9071/6571/9171) | conversation |
| 2026-11-13T09:00Z | 1 | maintainer (relayed by the main session) | G1 approved: D1 volume + metadata table behind authenticated `/api/images/{id}`; D2 png, jpeg, gif, webp only, 10 MB; D3 MCP read only (URLs in `get_task`/`get_idea`), coverage reason for the upload route; D4 task and idea text and their comments, not canvas notes (approved 2026-11-13) | scope.md |
| 2026-11-13T09:40Z | 2-3 | claude (claude-opus-5-5, background agent) | Spec drafted: scope (D1-D10), 15 requirements, 10 risks, design, 4 tasks; ADR-0018 (storage), ADR-0019 (Pillow) Proposed | specs/TT-071/, docs/adr/0018-*, docs/adr/0019-* |
| 2026-11-13T10:10Z | 2+3 | maintainer (relayed by the main session) | G2+G3 approved (Class A, one approval). D5, D6, D9 accepted; D10 accepted as an exception to TT-057 (noted in CLAUDE.md); promotion must copy the idea's images to each task (new REQ-TT-071-16, scope D11); ADRs renumbered to ADR-0018 (storage) and ADR-0019 (Pillow), migration to 0024 (down_revision 0022 until TT-070's 0023 merges); ADR-0018 and ADR-0019 Accepted | requirements.md, risk.md, design.md, tasks.md, docs/adr/0018-*, docs/adr/0019-* |
| 2026-11-13T10:15Z | 3 | claude (claude-opus-5-5, background agent) | Pillow 13.0.0 advisory check: `pip-audit` no known vulnerabilities; OSV none; recorded in ADR-0019 | docs/adr/0019-* |
| 2026-11-13T10:40Z | 4 | claude (claude-opus-5-5, background agent) | Task 1: migration test and `tests/test_images_deploy.py` seen failing (no table; prod `!reset` dropped the api's volumes; no nginx limit), then 0024, model, volume, nginx, Pillow pin; `alembic check` clean | backend, compose, nginx |
| 2026-11-13T11:20Z | 4 | claude (claude-opus-5-5, background agent) | Task 2: `test_images.py` seen failing (13 of 13), then service, routes, purge hooks, promotion copy, MCP; a GIF comment survived the first re-encode (Pillow re-reads it while seeking), fixed by detached frame copies; backend 551 passed, ruff clean. Spec corrections: board roles cannot hide a board (REQ-06 acceptance), split promotion copies no text (REQ-16 acceptance) | backend, requirements.md, design.md |
