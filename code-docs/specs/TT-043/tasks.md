---
title: "Tasks: TT-043"
summary: "The ordered build tasks of TT-043, each with its requirements and tests."
type: "spec"
status: "done"
tags: ["spec", "tt-043"]
aliases: ["TT-043"]
related: []
updated: 2026-11-07
---

# Tasks: TT-043

_Ordered; one red-green-refactor cycle each. Status: G3 approved by the main session on the maintainer's behalf (2026-11-07)._

| # | Task | Requirements | Tests | Status |
|---|---|---|---|---|
| 1 | unittest running the wrapper in a temporary git checkout without and with a script; seen failing ("can't open file .../scripts/pre_push.py", exit 2). Then the wrapper | REQ-TT-043-01 | TEST-TT-043-01 | done |
| 2 | unittest for `fresh` and `make -n evidence`; seen failing (no `fresh`; `playwright test` in the dry run). Then `fresh`, `main`, `commit_and_push`, Makefile; README and CLAUDE.md | REQ-TT-043-02 | TEST-TT-043-02 | done |

## Test plan
| Test | Where | Verifies |
|---|---|---|
| TEST-TT-043-01 | `tests/test_pre_push_wrapper.py` | REQ-TT-043-01 |
| TEST-TT-043-02 | `tests/test_publish_evidence.py` | REQ-TT-043-02 |
