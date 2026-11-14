---
title: "Activity log: TT-075"
summary: "Append-only record of the phases, gates and agent work of TT-075."
type: "spec"
status: "done"
tags: ["spec", "tt-075"]
aliases: ["TT-075"]
related: []
updated: 2026-11-13
---

# Activity log: TT-075

| Timestamp (UTC) | Phase | Actor | Action | Artifact |
|---|---|---|---|---|
| 2026-11-13T00:00Z | 1 | main session (on the maintainer's behalf) | G1 approved: the task description as written, approved by the maintainer on 2026-11-13 | scope.md |
| 2026-11-13T00:00Z | 2 | claude (background agent) | Requirements, risk and design drafted; waiting for G2+G3 | specs/TT-075/ |
| 2026-11-13T00:00Z | 2+3 | main session (on the maintainer's behalf) | G2+G3 approved by the maintainer (2026-11-13) | requirements.md, risk.md, design.md |
| 2026-11-13T00:00Z | 4 | claude (background agent) | TEST-TT-075-01 seen failing on `users` (circular import), then `normalize_username` moved to `services/usernames.py`; pytest 580 passed, ruff clean; make check e2e: 243 passed, 4 failed (home-groups, idea-status, ideas, roadmap-fill; unrelated, all pass on rerun) | backend |
| 2026-11-13T00:00Z | 6 | main session (on the maintainer's behalf) | G4 approved by the maintainer (2026-11-13) | verification.md |
