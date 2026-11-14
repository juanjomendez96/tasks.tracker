---
title: "Activity log: TT-041"
summary: "Append-only record of the phases, gates and agent work of TT-041."
type: "spec"
status: "done"
tags: ["spec", "tt-041"]
aliases: ["TT-041"]
related: []
updated: 2026-11-07
---

# Activity log: TT-041

_Append-only. Add a row when something happens, not afterwards. Never edit or delete earlier rows; correct with a new row._

| Timestamp (UTC) | Phase | Actor | Action | Artifact |
|---|---|---|---|---|
| 2026-11-07T00:10Z | 0 | claude (claude-opus-5-5, background agent) | Started TT-041 in worktree branch `fix/tt-041-personal-board-my-work`, own stack `tt-041` (ports 6473/9300/6732/9380). The maintainer is asleep and delegated all gates to the main session; one PR for the whole task; every open-point proposal accepted (D1-D7) | conversation |
| 2026-11-07T00:40Z | 0-3 | claude (claude-opus-5-5, background agent) | Spec drafted: scope (D1-D14), 16 requirements, 8 risks, design, 6 tasks, ADR-0012 | specs/TT-041/, docs/adr/0012-personal-projects-are-visible-only-to-their-owner.md |
| 2026-11-07T00:40Z | 1 | main session (on the maintainer's behalf) | G1 approved by the main session on the maintainer's behalf (delegated overnight; decisions D1-D7 are the maintainer's, D8-D14 the agent's within scope) | scope.md |
| 2026-11-07T00:40Z | 2+3 | main session (on the maintainer's behalf) | G2+G3 approved by the main session on the maintainer's behalf (Class A, one approval); ADR-0012 Accepted | requirements.md, risk.md, design.md, tasks.md |
| 2026-11-07T01:10Z | 4 | claude (claude-opus-5-5, background agent) | Task 1: `test_personal_project.py` seen failing (no `/api/me/personal`), then migration 0017, `permissions.project_role`/`visible_clause`, `projects.ensure_personal`, switched-off paths; 10 passed | backend |
| 2026-11-07T01:25Z | 4 | claude (claude-opus-5-5, background agent) | Task 2: `test_assignee.py` seen failing (5, no `assignee` field), then `permissions.writers`/`who_can_see`, tasks, boards, MCP; 5 passed | backend |
| 2026-11-07T01:35Z | 4 | claude (claude-opus-5-5, background agent) | Task 3: `test_my_work.py` seen failing (no route, no tool), then `services/my_work.py`, `GET /api/me/tasks`, `list_my_tasks`; backend 447 passed | backend |
| 2026-11-07T02:00Z | 4 | claude (claude-opus-5-5, background agent) | Tasks 4-5: `assignee.spec.ts` and `my-work.spec.ts` seen failing (4 failed), then the UI; evidence `assignee-picker`, `personal-board`, `my-work` looked at. Full Playwright run: 148 passed, `audit.spec.ts` failed (its `getByText(username)` now also matched a hidden Assignee option); fixed to visible text only | frontend, e2e |
| 2026-11-07T02:10Z | 5 | claude (claude-opus-5-5, background agent) | Task 6: docs and `tests/test_docs_personal.py` (written after the docs, confirmed red against the previous CLAUDE.md). Security review added RISK-TT-041-09 (accepted); RISK-TT-041-02's category reworded so the trace tool reads its control; design.md's rejected-alternative line cites TT-007 instead of the still-Proposed ADR-0004 (wording only) | specs/TT-041/, docs |
| 2026-11-07T02:10Z | 5 | claude (claude-opus-5-5, background agent) | Coordination: migration is `0017` now; TT-040 adds its own 0017, so on rebase this one becomes `0018` with `down_revision = "0017"`. No push (main session's instruction) | backend/alembic |
| 2026-11-07T02:40Z | 5 | claude (claude-opus-5-5, background agent) | `make check` on c84e521: pytest 447, unittest 106, ruff/alembic/tsc clean, Playwright 148/149 (`ideas.spec.ts` flaked once, 18/18 on 3 repeats); verification and matrix committed (d52dae9) | verification.md |
| 2026-11-07T02:50Z | 6 | main session (on the maintainer's behalf) | G4 approved by the main session on the maintainer's behalf (overnight delegation): permissions.py diff and the three screenshots reviewed; dev DB checked, no project has slug `personal` or `personal-*` (RISK-TT-041-07 clear) | verification.md |
| 2026-11-07T02:50Z | 6 | claude (claude-opus-5-5, background agent) | Open: the trace check's one gap, ADR-0004 (TT-007) still `Proposed`, is left for the maintainer to decide; its status is not changed here. Not pushed: waiting for TT-040 to merge, then rebase (migration becomes 0018) | log.md |
| 2026-11-07T03:30Z | 7 | claude (claude-opus-5-5, background agent) | Rebased onto main a796bf7 (TT-040): `api/me.py` merged (preferences + personal + tasks), Sidebar keeps TT-040's UserMenu and adds My work/Personal, CLAUDE.md keeps both lines, matrix regenerated. Migration renamed `0018_assignee_and_personal_projects` (revision 0018, down_revision 0017 = `user_preferences`); stack DB recreated; `alembic check` clean | backend/alembic, docs |
