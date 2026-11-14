---
title: "Activity log: TT-058"
summary: "Append-only record of the phases, gates and agent work of TT-058."
type: "spec"
status: "done"
tags: ["spec", "tt-058"]
aliases: ["TT-058"]
related: []
updated: 2026-11-07
---

# Activity log: TT-058

_Append-only. Add a row when something happens, not afterwards. Never edit or delete earlier rows; correct with a new row._

| Timestamp (UTC) | Phase | Actor | Action | Artifact |
|---|---|---|---|---|
| 2026-11-07T16:40Z | 0 | claude (claude-opus-5-5, background agent) | Started TT-058 in worktree branch `fix/tt-058-ideas-status-board`, own stack `tt-058` (ports 6573/9400/6832/9480). Maintainer's decisions D1-D4 from the ticket | conversation |
| 2026-11-07T16:55Z | 0-3 | claude (claude-opus-5-5, background agent) | Spec drafted: scope (D1-D12, problem report for the raw markdown preview), 12 requirements, 4 risks, design, 5 tasks; no ADR | specs/TT-058/ |
| 2026-11-07T16:55Z | 1 | main session (on the maintainer's behalf) | G1 approved by the main session on the maintainer's behalf (delegation, 2026-11-07) | scope.md |
| 2026-11-07T16:55Z | 2+3 | main session (on the maintainer's behalf) | G2+G3 approved by the main session on the maintainer's behalf (delegation, 2026-11-07; Class A, one approval) | requirements.md, risk.md, design.md, tasks.md |
| 2026-11-07T17:05Z | 4 | claude (claude-opus-5-5, background agent) | Task 1: `test_idea_status.py` seen failing (`/ideas/counts` parsed as an idea id, no `tasks_done`, `inventor` ignored); then `_scoped`, `_progress`, `counts`, route, schemas, MCP `inventor`, coverage entry; 17 idea tests pass | backend |
| 2026-11-07T17:15Z | 4 | claude (claude-opus-5-5, background agent) | Task 2: `test_idea_status_contrast.py` seen failing (no `status.tsx` yet); then `status.tsx` with the tokens; 2 tests pass | tests, frontend |
| 2026-11-07T17:25Z | 4 | claude (claude-opus-5-5, background agent) | Task 3: `idea-status.spec.ts` seen failing on the old page (6 failed: no counts, badges or progress, raw preview); then the list, `IdeaParts`, `lib/markdown.ts`, `IdeaDialog`; 6 pass; evidence looked at | frontend, e2e |
| 2026-11-07T17:35Z | 4 | claude (claude-opus-5-5, background agent) | Task 4, correction to the TDD order: `IdeasBoard.tsx` was written with task 3, so `idea-board.spec.ts` and `phone/idea-board.spec.ts` were never seen failing against a missing board (only on a selector clash); they pass; evidence looked at (light, dark, phone). `phone/pages.spec.ts` gains the board route and passes | e2e |
| 2026-11-07T17:38Z | 4 | claude (claude-opus-5-5, background agent) | `idea-inventor.spec.ts` failed: the filter's options read "Idea by <name>" like the rows; the options now name only the person | frontend |
| 2026-11-07T18:20Z | 5 | claude (claude-opus-5-5, background agent) | Docs: README, CLAUDE.md, data-model, mcp-tools. Rebased on origin/main (v0.0.46) | docs |
| 2026-11-07T19:05Z | 5 | claude (claude-opus-5-5, background agent) | `make check` on 5c9a13e green (pytest 508, unit 136, Playwright 218); verification rows written; matrix regenerated | verification.md |
| 2026-11-07T19:05Z | 6 | main session (on the maintainer's behalf) | G4 approved by the main session on the maintainer's behalf (delegation, 2026-11-07) | verification.md |
