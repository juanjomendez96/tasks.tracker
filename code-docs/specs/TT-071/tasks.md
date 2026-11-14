---
title: "Tasks: TT-071"
summary: "The ordered build tasks of TT-071, each with its requirements and tests."
type: "spec"
status: "done"
tags: ["spec", "tt-071"]
aliases: ["TT-071"]
related: []
updated: 2026-11-13
---

# Tasks: TT-071

_Ordered; one red-green-refactor cycle each; one commit per task (`fix(TT-071): ...`). Status: G3 approved by the maintainer (2026-11-13)._

| # | Task | Requirements | Tests | Status |
|---|---|---|---|---|
| 1 | Migration test and compose/nginx checks seen failing; then migration 0024, `Image` model, volume, nginx limit, Pillow pin | REQ-TT-071-15 | TEST-TT-071-16 | `backend/tests/test_images.py` | REQ-TT-071-16 |
| TEST-TT-071-15 | done |
| 2 | Backend tests for upload, types, sizes, metadata, read access, headers, upload roles, deletion, purge, MCP seen failing; then `images.py`, routes, `TooLarge`, delete hooks, scheduler, MCP, coverage map | REQ-TT-071-01..10, REQ-TT-071-16 | TEST-TT-071-01..10, TEST-TT-071-16 | done |
| 3 | Playwright: paste and drop into a description, render after reload, external image not loaded, lightbox, comment upload, idea upload, phone picker (evidence) seen failing; then the UI | REQ-TT-071-11..14 | TEST-TT-071-11..14 | done |
| 4 | Docs (CLAUDE.md, README, architecture, data-model, mcp-tools, ADR-0018, ADR-0019); `make check`; verification and matrix | all | all | done |

## Test plan
| Test | Where | Verifies |
|---|---|---|
| TEST-TT-071-01 | `backend/tests/test_images.py` | REQ-TT-071-01 |
| TEST-TT-071-02 | `backend/tests/test_images.py` | REQ-TT-071-02 |
| TEST-TT-071-03 | `backend/tests/test_images.py` | REQ-TT-071-03 |
| TEST-TT-071-04 | `backend/tests/test_images.py` | REQ-TT-071-04 |
| TEST-TT-071-05 | `backend/tests/test_images.py` | REQ-TT-071-05 |
| TEST-TT-071-06 | `backend/tests/test_images.py` | REQ-TT-071-06 |
| TEST-TT-071-07 | `backend/tests/test_images.py` | REQ-TT-071-07 |
| TEST-TT-071-08 | `backend/tests/test_images.py` | REQ-TT-071-08 |
| TEST-TT-071-09 | `backend/tests/test_images.py` | REQ-TT-071-09 |
| TEST-TT-071-10 | `backend/tests/test_images.py` (MCP), `test_mcp_coverage.py` | REQ-TT-071-10 |
| TEST-TT-071-11 | `e2e/tests/images.spec.ts` | REQ-TT-071-11 |
| TEST-TT-071-12 | `e2e/tests/images.spec.ts` | REQ-TT-071-12 |
| TEST-TT-071-13 | `e2e/tests/images.spec.ts` | REQ-TT-071-13 |
| TEST-TT-071-14 | `e2e/tests/phone/images.spec.ts` | REQ-TT-071-14 |
| TEST-TT-071-15 | `backend/tests/test_migration.py`, `tests/test_images_deploy.py` | REQ-TT-071-15 |
