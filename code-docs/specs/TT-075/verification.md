---
title: "Verification: TT-075"
summary: "Which test verified which requirement of TT-075, with commit, date and result."
type: "spec"
status: "done"
tags: ["spec", "tt-075"]
aliases: ["TT-075"]
related: []
updated: 2026-11-13
---

# Verification: TT-075

| Test | Requirement | Command | Commit | Date | Result |
|---|---|---|---|---|---|
| TEST-TT-075-01 | REQ-TT-075-01 | `make check` (pytest `tests/test_service_imports.py`, one case per service module) | 7de53ec + working tree | 2026-11-13 | pass |
| TEST-TT-075-02 | REQ-TT-075-02 | `make check` (pytest `tests/test_service_imports.py`; existing `tests/test_accounts.py` unchanged) | 7de53ec + working tree | 2026-11-13 | pass |

TEST-TT-075-01 was seen failing on `users` before the move (circular import), then passing.

`make check`: pytest 580 passed, ruff clean, unit tests 138 OK. Playwright 243 passed, 4 failed
(`home-groups`, `idea-status`, `ideas`, `roadmap-fill`). They failed under parallel load from several
stacks on one machine; all 21 tests of those four specs passed when rerun alone, and none touches
usernames. The pre-push hook reruns the whole e2e suite at push time and is the gate for them.
