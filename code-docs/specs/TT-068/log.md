---
title: "Activity log: TT-068"
summary: "Append-only record of the phases, gates and agent work of TT-068."
type: "spec"
status: "done"
tags: ["spec", "tt-068"]
aliases: ["TT-068"]
related: []
updated: 2026-11-07
---

# Activity log: TT-068

_Append-only. Add a row when something happens, not afterwards. Never edit or delete earlier rows; correct with a new row._

| Timestamp (UTC) | Phase | Actor | Action | Artifact |
|---|---|---|---|---|
| 2026-11-07T20:00Z | 0 | main session (on the maintainer's behalf) | Asked a background agent to build TT-068 on branch `fix/tt-068-home-cards`, quoting the maintainer: "I like the new look of the home page, but add the My numbers, ideas and claude, and recent activity to new cards below My tasks" | conversation |
| 2026-11-07T20:15Z | 0-3 | claude (claude-opus-5-5, background agent) | Spec drafted: scope (D1-D5), 3 requirements, 2 risks, design, 2 tasks; no ADR | specs/TT-068/ |
| 2026-11-07T20:15Z | 1 | main session (on the maintainer's behalf) | G1 approved by the main session on the maintainer's behalf (delegation given with the request, 2026-11-07) | scope.md |
| 2026-11-07T20:15Z | 2+3 | main session (on the maintainer's behalf) | G2+G3 approved by the main session on the maintainer's behalf (delegation, 2026-11-07; Class A, one approval) | requirements.md, risk.md, design.md, tasks.md |
| 2026-11-07T20:30Z | 0 | main session (on the maintainer's behalf) | Added the maintainer's second request to TT-068: "when there are a lot of tasks assigned, the list is too long, make it collapsable so I can have a clean view" | conversation, TT-068 |
| 2026-11-07T20:40Z | 1-3 | claude (claude-opus-5-5, background agent) | Spec extended: scope D6-D12 (D12: no max height), REQ-TT-068-04 to -06, RISK-TT-068-03 and -04, design, task 3 | specs/TT-068/ |
| 2026-11-07T20:40Z | 1-3 | main session (on the maintainer's behalf) | G1 and G2+G3 for the extension approved by the main session on the maintainer's behalf (delegation given with the request, 2026-11-07) | scope.md, requirements.md, risk.md, design.md, tasks.md |
| 2026-11-07T20:42Z | 3 | claude (claude-opus-5-5, background agent) | Correction to the row above: the folding task is task 2 in tasks.md (renumbered so docs stay last), not task 3 | tasks.md |
| 2026-11-07T21:00Z | 4 | claude (claude-opus-5-5, background agent) | Tasks 1 and 2: the updated and new Home tests seen failing against the TT-066 UI (10 of 14 failed: old order, no cards, no "· n" headings, no Collapse all, no zero-week line), then `Block` as a card, the cards under My tasks, the zero-week line, `groups.ts` and folding in `MyTasks`; 16 passed with the phone page-frame tests. One commit for both: their tests share `home.spec.ts` | frontend, e2e |
| 2026-11-07T21:10Z | 4 | claude (claude-opus-5-5, background agent) | Evidence `home-cards`, `home-cards-dark`, `phone-home-cards`, `home-tasks-collapsed` looked at; after the first look the phone's Collapse all / Expand all lost their 44px height (a toolbar row like Filters, which is not 44px either) and the collapsed screenshot waits for the chevrons to turn | e2e/evidence |
| 2026-11-07T21:30Z | 5 | claude (claude-opus-5-5, background agent) | Task 3: docs (CLAUDE.md, README) in the build commit; `make check` on e6b3000: pytest 534, unit 136, ruff/alembic/tsc/build clean, Playwright 243 passed; matrix regenerated | verification.md, docs/samd/traceability.md |
| 2026-11-07T21:30Z | 6 | main session (on the maintainer's behalf) | G4 approved by the main session on the maintainer's behalf (delegation given with the request, 2026-11-07); the main session looks at the screenshots before merging | verification.md |
