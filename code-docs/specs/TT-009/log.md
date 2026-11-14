---
title: "Activity log: TT-009"
summary: "Append-only record of the phases, gates and agent work of TT-009."
type: "spec"
status: "draft"
tags: ["spec", "tt-009"]
aliases: ["TT-009"]
related: []
updated: 2026-11-03
---

# Activity log: TT-009

_Append-only. Add a row when something happens, not afterwards. Never edit or delete earlier rows; correct with a new row._

| Timestamp (UTC) | Phase | Actor | Action | Artifact |
|---|---|---|---|---|
| 2026-11-02T22:08Z | 0 | claude (claude-haiku-5-5) | intake: ticket TT-009 read from the board; Class A (not a medical device, see docs/samd/config.md); spec folder created | specs/TT-009/ |
| 2026-11-02T22:08Z | 1 | claude (claude-haiku-5-5) | scope drafted, with two open points for G1 (deleted columns and done status; server-side grouping with the browser time zone) | specs/TT-009/scope.md |
| 2026-11-02T22:08Z | 2 | claude (claude-haiku-5-5) | requirements drafted (REQ-TT-009-01 to -19, one per KPI and the cross-cutting rules) and risks drafted (RISK-TT-009-01 to -10, each with a control or an accepted reason) | specs/TT-009/requirements.md, specs/TT-009/risk.md |
| 2026-11-02T22:08Z | 3 | claude (claude-haiku-5-5) | design drafted (service, endpoint, MCP tool, frontend folder, no schema change); ADR "Use Apache ECharts for charts" to be written as Proposed at G3; tasks drafted with planned TEST-TT-009-01 to -19 | specs/TT-009/design.md, specs/TT-009/tasks.md |
| 2026-11-02T22:08Z | G1 | maintainer | G1 pending approval (scope) | specs/TT-009/scope.md |
| 2026-11-02T22:08Z | G2+G3 | maintainer | G2 and G3 (requirements, risk, design and tasks) pending approval; for this Class A change they may be one approval | specs/TT-009/requirements.md, specs/TT-009/risk.md, specs/TT-009/design.md, specs/TT-009/tasks.md |
| 2026-11-02T22:08Z | 4 | claude (claude-haiku-5-5) | note: G1, G2 and G3 are pending maintainer approval. The build (phase 4) proceeds on the maintainer's instruction to complete the backlog overnight. No build work was done when this spec was written; build order and the TT-007 dependency are in tasks.md | specs/TT-009/tasks.md |
| 2026-11-03T23:30Z | 4 | claude (claude-sonnet-5-5) | build: tasks 1-13 built test-first in 9 commits on feat/tt-009-analytics (service and API, lead and cycle time, WIP/blocked/overdue/Claude share/ideas funnel, drill-down, get_kpis, ECharts 6.1.0 pinned with a SOUP check, page with tiles, URL filters, charts and drill-down). No migration. The ADR, README and docs are left to the documentation change. risk.md wording touched in two places only so trace_check reads the Control lines. G1, G2 and G3 remain pending the maintainer | specs/TT-009/tasks.md, specs/TT-009/verification.md |
