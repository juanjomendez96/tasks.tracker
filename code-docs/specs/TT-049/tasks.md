---
title: "Tasks: TT-049"
summary: "The ordered build tasks of TT-049, each with its requirements and tests."
type: "spec"
status: "done"
tags: ["spec", "tt-049"]
aliases: ["TT-049"]
related: []
updated: 2026-11-07
---

# Tasks: TT-049

_Ordered; one red-green-refactor cycle each. Status: G3 approved by the main session on the maintainer's behalf (delegation, 2026-11-07)._

| # | Task | Requirements | Tests | Status |
|---|---|---|---|---|
| 1 | unittest: `make -n typecheck` and `make -n check` name the e2e typecheck; seen failing. Then the Makefile; `make typecheck` seen failing on the spec error, then the type fix | REQ-TT-049-01 | TEST-TT-049-01 | done |
| 2 | unittest: the hook's typecheck step runs `make typecheck`; seen failing. Then `pre_push.py`; README/CLAUDE.md | REQ-TT-049-02 | TEST-TT-049-02 | done |

## Test plan
| Test | Where | Verifies |
|---|---|---|
| TEST-TT-049-01 | `tests/test_makefile_check.py`, plus `make typecheck` | REQ-TT-049-01 |
| TEST-TT-049-02 | `tests/test_pre_push.py` | REQ-TT-049-02 |
