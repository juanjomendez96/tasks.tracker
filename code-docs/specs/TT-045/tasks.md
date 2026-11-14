---
title: "Tasks: TT-045"
summary: "The ordered build tasks of TT-045, each with its requirements and tests."
type: "spec"
status: "done"
tags: ["spec", "tt-045"]
aliases: ["TT-045"]
related: []
updated: 2026-11-07
---

# Tasks: TT-045

_Ordered; one red-green-refactor cycle each; one commit for the task. Status: approved at G3._

| # | Task | Requirements | Tests | Status |
|---|---|---|---|---|
| 1 | Tests for the query count of a burst and for a mixed batch and a revoked member (seen failing), then batches in `subscribe`, `visible_projects`, one check per batch in `_stream`; docs | REQ-TT-045-01, 02 | TEST-TT-045-01, 02 | done |

## Test plan
| Test | Where | Verifies |
|---|---|---|
| TEST-TT-045-01 | `backend/tests/test_permissions.py` | REQ-TT-045-01 |
| TEST-TT-045-02 | `backend/tests/test_permissions.py` | REQ-TT-045-02 |
