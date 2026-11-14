---
title: "Tasks: TT-059"
summary: "The ordered build tasks of TT-059, each with its requirements and tests."
type: "spec"
status: "done"
tags: ["spec", "tt-059"]
aliases: ["TT-059"]
related: []
updated: 2026-11-07
---

# Tasks: TT-059

_Ordered; one red-green-refactor cycle each; one commit per task (`fix(TT-059): ...`). Status: G3 approved
(main session on the maintainer's behalf, delegation, 2026-11-07)._

| # | Task | Requirements | Tests | Status |
|---|---|---|---|---|
| 1 | Migration test seen failing; then migration 0022 and the `Notification` model | REQ-TT-059-13 | TEST-TT-059-13 | done |
| 2 | Backend tests for mentions, silence, self, list, lost access, read, live, pruning, MCP, candidates seen failing; then `notifications.py`, comment hook, per-user events, scheduler prune, routes, schemas, MCP tool, coverage map | REQ-TT-059-01..10 | TEST-TT-059-01..10 | done |
| 3 | Playwright: bell count, open from a notification, mark all read, picker, chips, phone bell (evidence); then the UI | REQ-TT-059-11, REQ-TT-059-12 | TEST-TT-059-11, TEST-TT-059-12 | done |
| 4 | Docs (CLAUDE.md, README, data-model, mcp-tools, ADR-0015); `make check`; verification and matrix | all | all | done |

## Test plan
| Test | Where | Verifies |
|---|---|---|
| TEST-TT-059-01 | `backend/tests/test_notifications.py` | REQ-TT-059-01 |
| TEST-TT-059-02 | `backend/tests/test_notifications.py` | REQ-TT-059-02 |
| TEST-TT-059-03 | `backend/tests/test_notifications.py` | REQ-TT-059-03 |
| TEST-TT-059-04 | `backend/tests/test_notifications.py` | REQ-TT-059-04 |
| TEST-TT-059-05 | `backend/tests/test_notifications.py` | REQ-TT-059-05 |
| TEST-TT-059-06 | `backend/tests/test_notifications.py` | REQ-TT-059-06 |
| TEST-TT-059-07 | `backend/tests/test_notifications.py` | REQ-TT-059-07 |
| TEST-TT-059-08 | `backend/tests/test_notifications.py` | REQ-TT-059-08 |
| TEST-TT-059-09 | `backend/tests/test_notifications.py` (MCP) | REQ-TT-059-09 |
| TEST-TT-059-10 | `backend/tests/test_notifications.py` | REQ-TT-059-10 |
| TEST-TT-059-11 | `e2e/tests/notifications.spec.ts`, `e2e/tests/phone/notifications.spec.ts` | REQ-TT-059-11 |
| TEST-TT-059-12 | `e2e/tests/notifications.spec.ts` | REQ-TT-059-12 |
| TEST-TT-059-13 | `backend/tests/test_migration.py` | REQ-TT-059-13 |
