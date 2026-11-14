---
title: "Activity log: TT-048"
summary: "Append-only record of the phases, gates and agent work of TT-048."
type: "spec"
status: "done"
tags: ["spec", "tt-048"]
aliases: ["TT-048"]
related: []
updated: 2026-11-07
---

# Activity log: TT-048

_Append-only. Add a row when something happens, not afterwards. Never edit or delete earlier rows; correct with a new row._

| Timestamp (UTC) | Phase | Actor | Action | Artifact |
|---|---|---|---|---|
| 2026-11-07T09:40Z | 0 | claude (claude-opus-5-5, background agent) | Started TT-048 in worktree branch `fix/tt-048-user-menu`, own stack `tt-048` (ports 6177/9004/6436/9084). The ticket's menu proposal is taken as decided (main session) | conversation |
| 2026-11-07T09:50Z | 0 | claude (claude-opus-5-5, background agent) | Investigation: a Playwright probe through the menu, its items, theme, back and reload saw no 401; overwriting the host's `tt_session` cookie (what any other stack on localhost does at sign-in) showed the sign-in page on the next data load. Root cause in scope.md | scope.md |
| 2026-11-07T09:55Z | 0-3 | claude (claude-opus-5-5, background agent) | Spec drafted: scope (D1-D6), 6 requirements, 3 risks, design, 4 tasks; no ADR | specs/TT-048/ |
| 2026-11-07T09:55Z | 1 | main session (on the maintainer's behalf) | G1 approved by the main session on the maintainer's behalf (delegation, 2026-11-07) | scope.md |
| 2026-11-07T09:55Z | 2+3 | main session (on the maintainer's behalf) | G2+G3 approved by the main session on the maintainer's behalf (delegation, 2026-11-07; Class A, one approval) | requirements.md, risk.md, design.md, tasks.md |
| 2026-11-07T09:58Z | 4 | claude (claude-opus-5-5, background agent) | Task 1: `test_each_stack_names_its_own_cookies` seen failing (no `stack_tag`), then per-stack names; backend 473 passed (c2751a2) | backend |
| 2026-11-07T10:10Z | 4 | claude (claude-opus-5-5, background agent) | Tasks 2-3: `user-menu.spec.ts` seen failing (no grouped menu); UI built; the re-login test then seen failing with the old `auth.py` of b91e71b (sign-in page) and passing with the fix; one commit for both tasks (5b29db5). Evidence looked at | frontend, e2e |
| 2026-11-07T10:30Z | 5 | claude (claude-opus-5-5, background agent) | Task 4: docs; `make check`: pytest 473, unit 124, ruff/alembic/tsc clean, Playwright 166 passed, 1 failed (TT-040 reload race in the test, fixed by waiting for the save; 3 clean reruns). Trace check 0 gaps; matrix regenerated | verification.md, docs/samd/traceability.md |
| 2026-11-07T10:30Z | 6 | main session (on the maintainer's behalf) | G4 approved by the main session on the maintainer's behalf (delegation, 2026-11-07) | verification.md |
