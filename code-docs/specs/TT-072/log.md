---
title: "Activity log: TT-072"
summary: "Append-only record of the phases, gates and agent work of TT-072."
type: "spec"
status: "done"
tags: ["spec", "tt-072"]
aliases: ["TT-072"]
related: []
updated: 2026-11-13
---

# Activity log: TT-072

_Append-only. Add a row when something happens, not afterwards. Never edit or delete earlier rows; correct with a new row._

| Timestamp (UTC) | Phase | Actor | Action | Artifact |
|---|---|---|---|---|
| 2026-11-13T00:00Z | 0 | main session (on the maintainer's behalf) | Started a background agent in a worktree for TT-072 on branch `fix/tt-072-drafts` | conversation |
| 2026-11-13T00:00Z | 1 | main session (on the maintainer's behalf) | G1 approved: the maintainer approved the task's proposed decisions D1 (guarded `localStorage` per person), D2 (title, description, output, new comments, tasks and ideas) and D3 (New task and New idea forms too) on 2026-11-13 | scope.md |
| 2026-11-13T00:00Z | 0-3 | claude (claude-sonnet-5-5, background agent) | Spec drafted: scope (D1-D8), 18 requirements, 6 risks, design, 7 tasks; ADR-0017 Proposed | specs/TT-072/, docs/adr/0016 |
| 2026-11-13T00:00Z | 2+3 | main session (on the maintainer's behalf) | G2+G3 approved by the maintainer (2026-11-13; Class A, one approval). Answers: Sign out deletes the person's drafts, session expiry keeps them (new REQ-TT-072-19); lane quick add out of scope; Escape keeps the draft and Cancel becomes Discard draft; comment drafts on tasks only; ADR renumbered 0017 and set Accepted | requirements.md, risk.md, design.md, tasks.md, docs/adr/0017 |
| 2026-11-13T00:00Z | 4 | claude (claude-sonnet-5-5, background agent) | Built test-first in 3 commits: store (spec seen failing on the missing module), draft style and contrast test (seen failing), UI (e2e specs and components); sign-out test checked to fail without the removal | e2e/tests/drafts*.spec.ts, frontend |
| 2026-11-13T00:00Z | 5 | claude (claude-sonnet-5-5, background agent) | `make check`: pytest 537, unit 140, ruff/alembic/tsc/build clean, Playwright 277 passed; evidence looked at; verification and matrix | verification.md, docs/samd/traceability.md |
| 2026-11-13T00:00Z | 4 | main session (on the maintainer's behalf) | G4 not given: review findings relayed (dark contrast measure, comment race, stale draft back to base, title phantom draft, marker parse cost, idea-delete test) | conversation |
| 2026-11-13T00:00Z | 4 | claude (claude-sonnet-5-5, background agent) | Review fixes test-first: TEST-TT-072-15 browser contrast measure (seen failing on links and the not-kept notice), TEST-TT-072-20 comment race, store unit tests, title phantom draft; REQ-TT-072-20 added | specs/TT-072/, e2e/tests/drafts*.spec.ts, frontend |
| 2026-11-13T00:00Z | 6 | main session (on the maintainer's behalf) | G4 approved by the maintainer (2026-11-13) after the review fixes | verification.md |
