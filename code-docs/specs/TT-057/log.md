---
title: "Activity log: TT-057"
summary: "Append-only record of the phases, gates and agent work of TT-057."
type: "spec"
status: "done"
tags: ["spec", "tt-057"]
aliases: ["TT-057"]
related: []
updated: 2026-11-07
---

# Activity log: TT-057

_Append-only. Add a row when something happens, not afterwards. Never edit or delete earlier rows; correct with a new row._

| Timestamp (UTC) | Phase | Actor | Action | Artifact |
|---|---|---|---|---|
| 2026-11-07T14:20Z | 0 | claude (claude-opus-5-5, background agent) | Started TT-057 together with TT-055 on branch `fix/tt-055-057-milestone-filter-reload-state` (one PR to save CI minutes), own stack `tt-055` (ports 6373/9200/6632/9280) | conversation |
| 2026-11-07T14:50Z | 0-3 | claude (claude-opus-5-5, background agent) | Audit of every route in `App.tsx` written into scope.md; spec drafted: 7 requirements, 3 risks, design, 4 tasks; no ADR. Analytics drill-down and the roadmap task dialog added from the audit; Security events has no filters or paging | specs/TT-057/ |
| 2026-11-07T14:50Z | 1 | main session (on the maintainer's behalf) | G1 approved by the main session on the maintainer's behalf (delegation, 2026-11-07) | scope.md |
| 2026-11-07T14:50Z | 2+3 | main session (on the maintainer's behalf) | G2+G3 approved by the main session on the maintainer's behalf (delegation, 2026-11-07; Class A, one approval) | requirements.md, risk.md, design.md, tasks.md |
| 2026-11-07T16:05Z | 4 | claude (claude-opus-5-5, background agent) | Tasks 1-3: `e2e/tests/reload-state.spec.ts` written first and seen failing (task, idea, user, note, drill not in the URL; the missing-task case already passed and stays as a guard), then `useDialogParam` and the pages. Built as one commit, not three: the pages share the helper | frontend, e2e |
| 2026-11-07T16:05Z | 4 | claude (claude-opus-5-5, background agent) | The audit found a task dialog on drill-down rows too: added to REQ-TT-057-05 (scope and requirement updated, for the G4 review). Blockers rows and Flow dots keep their dialog in React state: follow-up idea | scope.md, requirements.md |
| 2026-11-07T16:05Z | 4 | claude (claude-opus-5-5, background agent) | `user-access.spec.ts` failed: a controlled "Show removed" box lags behind the click because React Router changes the URL in a transition; the box is now uncontrolled with a key that follows the URL | frontend |
| 2026-11-07T16:45Z | 5 | claude (claude-opus-5-5, background agent) | `make check` on 7664490: pytest 476, unit 130, ruff/alembic/tsc/build clean, Playwright 202 passed. Docs (CLAUDE.md, README); trace check; matrix regenerated | verification.md, docs/samd/traceability.md |
| 2026-11-07T16:45Z | 6 | main session (on the maintainer's behalf) | G4 approved by the main session on the maintainer's behalf (delegation, 2026-11-07) | verification.md |
