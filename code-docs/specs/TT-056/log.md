---
title: "Activity log: TT-056"
summary: "Append-only record of the phases, gates and agent work of TT-056."
type: "spec"
status: "done"
tags: ["spec", "tt-056"]
aliases: ["TT-056"]
related: []
updated: 2026-11-07
---

# Activity log: TT-056

_Append-only. Add a row when something happens, not afterwards. Never edit or delete earlier rows; correct with a new row._

| Timestamp (UTC) | Phase | Actor | Action | Artifact |
|---|---|---|---|---|
| 2026-11-07T14:45Z | 0 | claude (claude-opus-5-5, background agent) | Started TT-056 in worktree branch `fix/tt-056-column-rules`, own stack `tt-056` (ports 6473/9300/6732/9380). Maintainer's decisions D1-D6 from the ticket; slicing decided for G1: one PR with all 19 rules | conversation |
| 2026-11-07T15:05Z | 0-3 | claude (claude-opus-5-5, background agent) | Spec drafted: scope (D1-D13), 29 requirements, 4 risks, design, 5 tasks; ADR-0014 | specs/TT-056/, docs/adr/0014-column-rules-per-board-no-override.md |
| 2026-11-07T15:05Z | 1 | main session (on the maintainer's behalf) | G1 approved by the main session on the maintainer's behalf (delegation, 2026-11-07; one PR with all 19 rules) | scope.md |
| 2026-11-07T15:05Z | 2+3 | main session (on the maintainer's behalf) | G2+G3 approved by the main session on the maintainer's behalf (delegation, 2026-11-07; Class A, one approval); ADR-0014 Accepted | requirements.md, risk.md, design.md, tasks.md |
| 2026-11-07T15:20Z | 4 | claude (claude-opus-5-5, background agent) | Task 1: `test_column_rules.py` seen failing (no `rules` on the board, no route); then 0021, model, schemas, `set_rules`, `drop_column`, route, activity sentence, coverage entry; TEST-01..03 pass, `alembic check` clean (7f476a6) | backend |
| 2026-11-07T15:25Z | 4 | claude (claude-opus-5-5, background agent) | Task 2: the 19 rule tests and the path / no-override tests seen failing (moves succeeded); then `RULES`, `check` in `create_task` and `move_task`; 24 pass (79ff176) | backend |
| 2026-11-07T15:30Z | 4 | claude (claude-opus-5-5, background agent) | Task 3: refusal and MCP tests seen failing (`refused` empty); then `refusals` in `board_view`, docstrings, docs/mcp-tools.md; backend suite 501 passed (06e20d9) | backend, docs |
| 2026-11-07T15:50Z | 4 | claude (claude-opus-5-5, background agent) | Task 4: `column-rules.spec.ts` and `phone/column-rules.spec.ts` seen failing against the old UI (no Rules group, no `data-refused`, no "(not allowed)" option); then the UI; 3 pass; evidence looked at | frontend, e2e |
| 2026-11-07T15:50Z | 4 | claude (claude-opus-5-5, background agent) | Correction: REQ-TT-056-27 reworded to the built editor (a rule is on while it has a column, instead of a separate on switch); same behaviour, one control fewer | requirements.md |
| 2026-11-07T16:05Z | 4 | claude (claude-opus-5-5, background agent) | Correction to the task 2 row: the rule tests were first seen failing because the rules route did not exist yet (401 on `PUT /boards/{id}/rules`), a missing behaviour; after task 1 they were not rerun red before the check was wired | log.md |
| 2026-11-07T16:20Z | 5 | claude (claude-opus-5-5, background agent) | First `make check`: two board-columns e2e tests failed ("WIP limit" label also matched the "Hard WIP limit" switch); switch renamed "Hard limit" (2fc6efd). `make check` on 2fc6efd: pytest 501, ruff and `alembic check` clean, typecheck and build clean, unit 131 OK, Playwright 193 passed | verification.md |
| 2026-11-07T16:25Z | 5 | claude (claude-opus-5-5, background agent) | Docs (README, CLAUDE.md, data-model, mcp-tools), ADR-0014, trace check 0 gaps for TT-056, matrix regenerated | docs/, specs/TT-056/ |
| 2026-11-07T16:25Z | 6 | main session (on the maintainer's behalf) | G4 approved by the main session on the maintainer's behalf (delegation, 2026-11-07) | verification.md |
