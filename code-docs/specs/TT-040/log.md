---
title: "Activity log: TT-040"
summary: "Append-only record of the phases, gates and agent work of TT-040."
type: "spec"
status: "done"
tags: ["spec", "tt-040"]
aliases: ["TT-040"]
related: []
updated: 2026-11-07
---

# Activity log: TT-040

_Append-only. Add a row when something happens, not afterwards. Never edit or delete earlier rows; correct with a new row._

| Timestamp (UTC) | Phase | Actor | Action | Artifact |
|---|---|---|---|---|
| 2026-11-07T01:00Z | 0 | claude (claude-opus-5-5, background agent) | Started TT-040 in worktree branch `fix/tt-040-themes-user-menu`, stack `tt-040` (ports 6373/9200/6632/9280) | conversation |
| 2026-11-07T01:00Z | 1 | main session (on the maintainer's behalf, delegated overnight 2026-11-07) | G1 approved: build the proposal as written; D1 the choice is saved on the account (maintainer's decision), localStorage as a guarded cache; D2 System is the default mode; D3 Security moves into the menu; D4 the five presets | scope.md |
| 2026-11-07T01:00Z | 2+3 | main session (on the maintainer's behalf, delegated overnight 2026-11-07) | G2+G3 approved (Class A): JSONB `users.preferences`, `GET`/`PATCH /api/me/preferences` validated against known presets and modes, not a security event, routes excluded from MCP with a reason, contrast test ink/surface >= 4.5:1 per preset x mode | requirements.md, risk.md, design.md, tasks.md |
| 2026-11-07T01:05Z | 0-3 | claude (claude-opus-5-5, background agent) | Spec written to the approved decisions: 9 requirements, 4 risks, design, 4 tasks | specs/TT-040/ |
| 2026-11-07T02:00Z | 4 | claude (claude-opus-5-5, background agent) | Tasks 1-3 built test-first (42dcdf5, bc9cac5, f1b5531): migration 0017, preferences routes, five presets, user menu; peek/menu conflict found and fixed; evidence looked at | specs/TT-040/tasks.md |
| 2026-11-07T02:15Z | 5 | claude (claude-opus-5-5, background agent) | `make check` green on f1b5531 (pytest 435, unittest 110, Playwright 150, alembic check clean); verification.md filled (self-review); trace check run; matrix regenerated | specs/TT-040/verification.md, docs/samd/traceability.md |
| 2026-11-07T02:15Z | 6 | pending | G4 waiting for approval (relayed by the main session); not pushed, no PR | verification.md |
| 2026-11-07T02:30Z | 6 | main session (on the maintainer's behalf, delegated overnight 2026-11-07) | G4 approved (relayed); evidence user-menu, user-menu-rail, board-ocean-dark, board-contrast-light looked at; push held until the pre-push hook fix (TT-042, in TT-038's PR) is on main | verification.md |
