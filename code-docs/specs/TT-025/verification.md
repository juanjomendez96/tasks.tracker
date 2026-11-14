---
title: "Verification: TT-025"
summary: "Which test verified which requirement of TT-025, with commit, date and result."
type: "spec"
status: "done"
tags: ["spec", "tt-025"]
aliases: ["TT-025"]
related: []
updated: 2026-11-03
---

# Verification: TT-025

| Test | Requirement | Command | Commit | Date | Result |
|---|---|---|---|---|---|
| TEST-TT-025-01 | REQ-TT-025-01 | `unittest tests/test_claude_session_hook.py` | 5759f0e | 2026-11-03 | pass |
| TEST-TT-025-02 | REQ-TT-025-02 | `pytest tests/test_session_capture.py` | 40aeb68 | 2026-11-03 | pass |
| TEST-TT-025-03 | REQ-TT-025-03 | `pytest tests/test_session_capture.py` | 40aeb68 | 2026-11-03 | pass |
| TEST-TT-025-04 | REQ-TT-025-04 | `pytest tests/test_session_capture.py` | 40aeb68 | 2026-11-03 | pass |
| TEST-TT-025-05 | REQ-TT-025-05 | `pytest tests/test_session_capture.py` | 40aeb68 | 2026-11-03 | pass |
| TEST-TT-025-06 | REQ-TT-025-06 | `pytest tests/test_session_capture.py` | b319c66 | 2026-11-03 | pass |
| TEST-TT-025-07 | REQ-TT-025-07 | `pytest tests/test_session_capture.py` | e7ec20e | 2026-11-03 | pass |
| TEST-TT-025-08 | REQ-TT-025-08 | `unittest tests/test_claude_session_hook.py` | 5759f0e | 2026-11-03 | pass |
| TEST-TT-025-09 | REQ-TT-025-09 | `unittest tests/test_claude_session_hook.py` | 5759f0e | 2026-11-03 | pass |
| TEST-TT-025-10 | REQ-TT-025-10 | `unittest tests/test_claude_session_hook.py` | 5759f0e | 2026-11-03 | pass |
| TEST-TT-025-11 | REQ-TT-025-11 | `unittest tests/test_claude_session_hook.py` | 5759f0e | 2026-11-03 | pass |
| TEST-TT-025-12 | REQ-TT-025-12 | `unittest tests/test_claude_session_hook.py` | 5759f0e | 2026-11-03 | pass |
| TEST-TT-025-13 | REQ-TT-025-13 | `unittest tests/test_doctor.py` | 8872f45 | 2026-11-03 | pass |
| TEST-TT-025-14 | REQ-TT-025-14 | `make e2e (tests/sessions.spec.ts), full suite twice` | ccd820f | 2026-11-03 | pass |
| TEST-TT-025-15 | REQ-TT-025-15 | `make e2e (tests/sessions.spec.ts) + pytest tests/test_session_capture.py` | ccd820f | 2026-11-03 | pass |

## Independent review
Self-review by the building agent: every test was seen failing for the missing behaviour before the code (the hook tests first failed because the script did not exist, then exposed a real defect: Python 3.9 on the host has no `datetime.UTC`, and the import crashed before the safety net with exit 1). Final runs: pytest 278 passed (13 new), stdlib unittest 49 passed (14 new), ruff, `alembic check` and `tsc` clean, migration 0014 down and up again; full Playwright suite run 1 95/96 (the known flaky `members.spec` from TT-012, fixed on the TT-017 branch, not here), run 2 96/96. The e2e tests run the real hook script against the tt-025 API and an MCP call, end to end.

## Release review (G4)
- **Approved by (role):** <filled in by a human>
- **Signature / QMS record:** <reference to the signed record in the QMS; never filled in by Claude>
