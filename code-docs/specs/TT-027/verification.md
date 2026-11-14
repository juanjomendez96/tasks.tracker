---
title: "Verification: TT-027"
summary: "Which test verified which requirement of TT-027, with commit, date and result."
type: "spec"
status: "done"
tags: ["spec", "tt-027"]
aliases: ["TT-027"]
related: []
updated: 2026-11-03
---

# Verification: TT-027

_One row per test run that counts as evidence. Result is `pass` or `fail`. Record the commit the run was made on._

| Test | Requirement | Command | Commit | Date | Result |
|---|---|---|---|---|---|
| TEST-TT-027-01 | REQ-TT-027-01 | `docker compose exec api pytest tests/test_session_agents.py`; `python3 -m unittest tests.test_claude_session_hook`; `make e2e` (sessions.spec.ts) | 794b00f | 2026-11-03 | pass |
| TEST-TT-027-02 | REQ-TT-027-02 | `docker compose exec api pytest tests/test_session_agents.py`; `python3 -m unittest tests.test_claude_session_hook` | 794b00f | 2026-11-03 | pass |
| TEST-TT-027-03 | REQ-TT-027-03 | `python3 -m unittest tests.test_claude_session_hook` (a real git worktree) | 794b00f | 2026-11-03 | pass |
| TEST-TT-027-04 | REQ-TT-027-04 | `python3 -m unittest tests.test_claude_session_hook` | 794b00f | 2026-11-03 | pass |
| TEST-TT-027-05 | REQ-TT-027-05 | `python3 -m unittest tests.test_install_user_hooks tests.test_doctor` | 794b00f | 2026-11-03 | pass |
| TEST-TT-027-06 | REQ-TT-027-06 | `python3 -m unittest tests.test_doctor` | 794b00f | 2026-11-03 | pass |
| TEST-TT-027-07 | REQ-TT-027-07 | `make e2e` (tests/sessions.spec.ts), full suite | 794b00f | 2026-11-03 | pass |
| TEST-TT-027-08 | REQ-TT-027-08 | `python3 -m unittest discover -s tests` (tests/test_docs_sessions.py) | 794b00f | 2026-11-03 | pass |

## Independent review
Self-review against the requirements by the building agent (no separate reviewer agent was run):
- Every test was written first and seen failing for the right reason (backend 3 red, hook 3 red, installer and doctor 7 red, e2e red), then passing.
- RISK-TT-027-01: in `--user` mode without a marker the hook makes no request at all and writes no log line (tested). RISK-TT-027-04: `last_assistant_message` is never read; a test checks it never reaches the tracker.
- Migration `0016` rehearsed on the tt-027 database: upgrade, downgrade 0015, upgrade, `alembic check` clean.
- The hook, installer and doctor parse as Python 3.9 (the host's Python).
- Full backend suite 370 passed; ruff and `tsc` clean; 56 stdlib tests OK; full Playwright suite 120/120.
- Evidence screenshot looked at: `session-agents`.

## Release review (G4)
Approved by the maintainer on 2026-11-03 ("Approve").
