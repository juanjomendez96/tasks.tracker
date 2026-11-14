---
title: "Activity log: TT-064"
summary: "Append-only record of the phases, gates and agent work of TT-064."
type: "spec"
status: "done"
tags: ["spec", "tt-064"]
aliases: ["TT-064"]
related: []
updated: 2026-11-07
---

# Activity log: TT-064

_Append-only. Add a row when something happens, not afterwards. Never edit or delete earlier rows; correct with a new row._

| Timestamp (UTC) | Phase | Actor | Action | Artifact |
|---|---|---|---|---|
| 2026-11-07T17:00Z | 0 | claude (claude-opus-5-5, background agent) | Started TT-064 in worktree branch `fix/tt-064-home`, own stack `tt-064` (ports 6873/9700/7132/9780). Decisions D1-D5 taken by the maintainer (task TT-064) | conversation |
| 2026-11-07T17:15Z | 0-3 | claude (claude-opus-5-5, background agent) | Spec drafted: scope (D1-D16; storage of the last visit decided as a `last_seen` map in `users.preferences`, no migration), 14 requirements, 5 risks, design, 3 tasks; no ADR | specs/TT-064/ |
| 2026-11-07T17:15Z | 1 | main session (on the maintainer's behalf) | G1 approved by the main session on the maintainer's behalf (delegation, 2026-11-07) | scope.md |
| 2026-11-07T17:15Z | 2+3 | main session (on the maintainer's behalf) | G2+G3 approved by the main session on the maintainer's behalf (delegation, 2026-11-07; Class A, one approval) | requirements.md, risk.md, design.md, tasks.md |
| 2026-11-07T17:25Z | 4 | claude (claude-opus-5-5, background agent) | Task 1: `test_home.py` seen failing (8, no route; refusals empty), then `home.py`, visits in `board_view`, refusals in `my_work`, `activity_out`, route, MCP `get_home`, coverage; backend 527 passed | backend |
| 2026-11-07T18:15Z | 4 | claude (claude-opus-5-5, background agent) | Task 2: Playwright `home.spec.ts` and `phone/home.spec.ts` seen failing (5), then `features/home/`, sidebar Home, ⌘K, `/me` redirect, empty state; My work page deleted; evidence `home`, `home-dark`, `phone-home`, `phone-page-home` looked at | frontend, e2e |
| 2026-11-07T18:25Z | 5 | claude (claude-opus-5-5, background agent) | Task 3: docs; rebased on origin/main 6d04266 (TT-063; CLAUDE.md and README conflicts resolved); `make check` on fac63d5: pytest 528, unit 136, ruff/alembic/tsc/build clean, Playwright 234 passed | verification.md |
| 2026-11-07T18:30Z | 6 | main session (on the maintainer's behalf) | G4 approved by the main session on the maintainer's behalf (delegation, 2026-11-07) | verification.md |
