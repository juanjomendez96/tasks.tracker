---
title: "Activity log: TT-066"
summary: "Append-only record of the phases, gates and agent work of TT-066."
type: "spec"
status: "done"
tags: ["spec", "tt-066"]
aliases: ["TT-066"]
related: []
updated: 2026-11-07
---

# Activity log: TT-066

_Append-only. Add a row when something happens, not afterwards. Never edit or delete earlier rows; correct with a new row._

| Timestamp (UTC) | Phase | Actor | Action | Artifact |
|---|---|---|---|---|
| 2026-11-07T18:15Z | 0 | main session (on the maintainer's behalf) | Asked the TT-065 background agent to build TT-066 on branch `fix/tt-065-home-later-blocks` (same Home files, one PR), with the direction quoted in scope.md | conversation |
| 2026-11-07T18:30Z | 0-3 | claude (claude-opus-5-5, background agent) | Spec drafted: scope (D1-D6), 4 requirements, 3 risks, design, 2 tasks; no ADR | specs/TT-066/ |
| 2026-11-07T18:30Z | 1 | main session (on the maintainer's behalf) | G1 approved by the main session on the maintainer's behalf (delegation given with the request, 2026-11-07) | scope.md |
| 2026-11-07T18:30Z | 2+3 | main session (on the maintainer's behalf) | G2+G3 approved by the main session on the maintainer's behalf (delegation, 2026-11-07; Class A, one approval) | requirements.md, risk.md, design.md, tasks.md |
| 2026-11-07T18:55Z | 4 | claude (claude-opus-5-5, background agent) | Task 1: the rewritten Home tests seen failing against the TT-064 UI (8 of 9 failed: no strip, no Filters button, old regions), then the layout, strip, rows, Filters popover, side column; 9 passed; evidence `home-redesign`, `home-redesign-dark`, `phone-home-redesign` looked at (key column widened, phone greeting smaller after the first look) | frontend, e2e |
| 2026-11-07T19:20Z | 5 | claude (claude-opus-5-5, background agent) | Task 2: docs (CLAUDE.md, README); `make check` on 5172cbc: pytest 534, unit 136, ruff/alembic/tsc/build clean, Playwright 238 passed; matrix regenerated | verification.md, docs/samd/traceability.md |
| 2026-11-07T19:20Z | 6 | main session (on the maintainer's behalf) | G4 approved by the main session on the maintainer's behalf (delegation given with the request, 2026-11-07); the main session looks at the screenshots before merging | verification.md |
