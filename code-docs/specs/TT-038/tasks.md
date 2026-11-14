---
title: "Tasks: TT-038"
summary: "The ordered build tasks of TT-038, each with its requirements and tests."
type: "spec"
status: "done"
tags: ["spec", "tt-038"]
aliases: ["TT-038"]
related: []
updated: 2026-11-07
---

# Tasks: TT-038

_Ordered; one red-green-refactor cycle each; one commit for the task. Status: approved at G3._

| # | Task | Requirements | Tests | Status |
|---|---|---|---|---|
| 1 | Playwright `ideas-scope.spec.ts` (delayed projects, unknown slug, `/ideas`); run on the base commit (pass: layout guard) and under the `ProjectLayout` mutation (TEST-01 and 02 fail) | REQ-TT-038-01, 02, 03 | TEST-TT-038-01, 02, 03 | done |
| 2 | `useIdeas(p, enabled)`; `Ideas` waits for the project id on a project route and hides the empty message meanwhile; tests green normally and under the mutation (mutation then reverted) | REQ-TT-038-01, 02, 03 | TEST-TT-038-01, 02, 03 | done |
| 3 | Full `make check`; CLAUDE.md line on the Ideas page | all | none (trace check) | done |

## Test plan
| Test | Where | Verifies |
|---|---|---|
| TEST-TT-038-01 | `e2e/tests/ideas-scope.spec.ts` | REQ-TT-038-01 |
| TEST-TT-038-02 | `e2e/tests/ideas-scope.spec.ts` | REQ-TT-038-02 |
| TEST-TT-038-03 | `e2e/tests/ideas-scope.spec.ts` | REQ-TT-038-03 |
