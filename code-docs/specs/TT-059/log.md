---
title: "Activity log: TT-059"
summary: "Append-only record of the phases, gates and agent work of TT-059."
type: "spec"
status: "done"
tags: ["spec", "tt-059"]
aliases: ["TT-059"]
related: []
updated: 2026-11-07
---

# Activity log: TT-059

_Append-only. Add a row when something happens, not afterwards. Never edit or delete earlier rows; correct with a new row._

| Timestamp (UTC) | Phase | Actor | Action | Artifact |
|---|---|---|---|---|
| 2026-11-07T15:40Z | 0 | claude (claude-opus-5-5, background agent) | Started TT-059 in worktree branch `fix/tt-059-mentions-notifications`, own stack `tt-059` (ports 6673/9500/6932/9580). Decisions D1-D5, G1a, G1b taken by the main session for the maintainer | conversation |
| 2026-11-07T15:55Z | 0-3 | claude (claude-opus-5-5, background agent) | Spec drafted: scope (D1-D11), 13 requirements, 5 risks, design, 4 tasks; ADR-0015 | specs/TT-059/, docs/adr/0015-notifications-one-table-per-user-events.md |
| 2026-11-07T15:55Z | 1 | main session (on the maintainer's behalf) | G1 approved by the main session on the maintainer's behalf (delegation, 2026-11-07) | scope.md |
| 2026-11-07T15:55Z | 2+3 | main session (on the maintainer's behalf) | G2+G3 approved by the main session on the maintainer's behalf (delegation, 2026-11-07; Class A, one approval); ADR-0015 Accepted | requirements.md, risk.md, design.md, tasks.md |
| 2026-11-07T15:58Z | 4 | claude (claude-opus-5-5, background agent) | Task 1: migration test seen failing (no table), then 0022 and the model; `alembic check` clean (cf17a92) | backend |
| 2026-11-07T16:20Z | 4 | claude (claude-opus-5-5, background agent) | Task 2: `test_notifications.py` seen failing (8 of 10), then service, hooks, routes, MCP tool; backend 513 passed (6a4d074) | backend |
| 2026-11-07T16:50Z | 4 | claude (claude-opus-5-5, background agent) | Task 3: Playwright desktop and phone seen failing (4), then the bell, picker and chips; evidence `mention-picker`, `mention-chip`, `notification-bell`, `phone-notification-bell` looked at (15e52a9) | frontend, e2e |
| 2026-11-07T17:00Z | 5 | claude (claude-opus-5-5, background agent) | Task 4: docs (1db6193); scope D9 corrected: a deleted comment also takes its notifications (cascade on `comment_id`, as built) | docs, scope.md |
| 2026-11-07T17:15Z | 5 | claude (claude-opus-5-5, background agent) | `make check` on 1db6193: pytest 513, unit 131, ruff/alembic/tsc/build clean, Playwright 211 passed and 1 timeout in `canvas.spec.ts` roles (unrelated, passed when rerun). Trace check 0 gaps; matrix regenerated | verification.md, docs/samd/traceability.md |
| 2026-11-07T17:15Z | 6 | main session (on the maintainer's behalf) | G4 approved by the main session on the maintainer's behalf (delegation, 2026-11-07) | verification.md |
