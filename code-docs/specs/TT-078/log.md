---
title: "Activity log: TT-078"
summary: "Append-only record of the phases, gates and agent work of TT-078."
type: "spec"
status: "done"
tags: ["spec", "tt-078"]
aliases: ["TT-078"]
related: []
updated: 2026-11-23
---

# Activity log: TT-078

_Append-only. Add a row when something happens, not afterwards. Never edit or delete earlier rows; correct with a new row._

| Timestamp (UTC) | Phase | Actor | Action | Artifact |
|---|---|---|---|---|
| 2026-11-23 | 0 | claude (claude-fable-5-2, background agent) | Asked by the main session to build TT-078 in its own worktree, branch `fix/tt-078-administration-naming`, stack `tt-078` | conversation |
| 2026-11-23 | 1, 2+3, 6 | maintainer | G1, G2+G3 and G4 approved in advance: "go full automatic, it is a small change" (relayed by the main session; Class A) | scope.md, requirements.md, risk.md, design.md, tasks.md |
| 2026-11-23 | 0-3 | claude (claude-fable-5-2, background agent) | Spec drafted: scope (D1-D5), 2 requirements, 1 risk, design, tasks; no ADR | specs/TT-078/ |
| 2026-11-23 | 4 | claude (claude-fable-5-2, background agent) | Browser tests renamed and extended first and seen failing (14 failed: no "Administration" heading, menu item or ⌘K row, no "Search users"), then the labels; the six changed specs passed (36) | e2e/tests/{user-menu,search,users,user-access,reload-state,copy}.spec.ts |
| 2026-11-23 | 5 | claude (claude-fable-5-2, background agent) | `make check` on b66206d: pytest 624, unit 166, Playwright 315 (app) and 99 (site) passed, none failed; verification rows written; matrix regenerated | verification.md |
