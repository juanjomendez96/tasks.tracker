---
title: "Activity log: TT-055"
summary: "Append-only record of the phases, gates and agent work of TT-055."
type: "spec"
status: "done"
tags: ["spec", "tt-055"]
aliases: ["TT-055"]
related: []
updated: 2026-11-07
---

# Activity log: TT-055

_Append-only. Add a row when something happens, not afterwards. Never edit or delete earlier rows; correct with a new row._

| Timestamp (UTC) | Phase | Actor | Action | Artifact |
|---|---|---|---|---|
| 2026-11-07T14:20Z | 0 | claude (claude-opus-5-5, background agent) | Started TT-055 together with TT-057 on branch `fix/tt-055-057-milestone-filter-reload-state` (one PR to save CI minutes), own stack `tt-055` (ports 6373/9200/6632/9280) | conversation |
| 2026-11-07T14:45Z | 0-3 | claude (claude-opus-5-5, background agent) | Spec drafted: scope, 3 requirements, 1 risk, design, 3 tasks; no ADR. Roadmap filter on the server (lane rows come from the server) | specs/TT-055/ |
| 2026-11-07T14:45Z | 1 | main session (on the maintainer's behalf) | G1 approved by the main session on the maintainer's behalf (delegation, 2026-11-07) | scope.md |
| 2026-11-07T14:45Z | 2+3 | main session (on the maintainer's behalf) | G2+G3 approved by the main session on the maintainer's behalf (delegation, 2026-11-07; Class A, one approval) | requirements.md, risk.md, design.md, tasks.md |
| 2026-11-07T15:00Z | 4 | claude (claude-opus-5-5, background agent) | Task 1: backend test seen failing (filter ignored), then `milestone` on the service, router and MCP | backend, docs/mcp-tools.md |
| 2026-11-07T15:15Z | 4 | claude (claude-opus-5-5, background agent) | Task 2: e2e seen failing (no Milestone select on board, roadmap or phone sheet), then the filter and both selects. The screenshot showed an active filter select with invisible text (`bg-transparent` won over the accent, also on Created by, Due date and Assignee); fixed with `selectChip` in FilterBar | frontend, e2e |
| 2026-11-07T16:45Z | 5 | claude (claude-opus-5-5, background agent) | `make check` on 7664490: pytest 476, unit 130, ruff/alembic/tsc/build clean, Playwright 202 passed. Docs (CLAUDE.md, README, docs/mcp-tools.md); trace check; matrix regenerated | verification.md, docs/samd/traceability.md |
| 2026-11-07T16:45Z | 6 | main session (on the maintainer's behalf) | G4 approved by the main session on the maintainer's behalf (delegation, 2026-11-07) | verification.md |
