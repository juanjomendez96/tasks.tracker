---
title: "Tasks: TT-077"
summary: "The ordered build tasks of TT-077, each with its requirements and tests."
type: "spec"
status: "done"
tags: ["spec", "tt-077"]
aliases: ["TT-077"]
related: []
updated: 2026-11-14
---

# Tasks: TT-077

| # | Task | Requirements | Tests | Status |
|---|---|---|---|---|
| 1 | Scaffold `site/`, `e2e/playwright.site.config.ts`, Makefile targets, `serve.mjs`; wiring tests seen failing | REQ-TT-077-10, 14 | TEST-TT-077-10, 14 | done |
| 2 | Board reducer and column rule, tests first | REQ-TT-077-03, 04, 05 | TEST-TT-077-03, 04, 05 | done |
| 3 | Claude script and demo reducer, tests first | REQ-TT-077-06 | TEST-TT-077-06 | done |
| 4 | Themes extracted from `theme.css`, fonts, contrast test, switcher | REQ-TT-077-07, 11 | TEST-TT-077-07, 11 | done |
| 5 | Page sections, images, diagram, version, meta | REQ-TT-077-01, 02, 09, 13 | TEST-TT-077-01, 02, 09, 13 | done |
| 6 | Demo UI: drag, "Move to", task view, terminal controls | REQ-TT-077-03..06, 12 | TEST-TT-077-03..06, 12 | done |
| 7 | Privacy, sub-path, phone and accessibility specs, evidence | REQ-TT-077-08, 10, 11 | TEST-TT-077-08, 10, 11 | done |
| 8 | Docs: feature page, CLAUDE.md, verification, matrix | all | none | done |

## Test plan
| Test | Where | Verifies |
|---|---|---|
| TEST-TT-077-01 | `e2e/site/tests/page.spec.ts` | REQ-TT-077-01 |
| TEST-TT-077-02 | `e2e/site/tests/page.spec.ts` | REQ-TT-077-02 |
| TEST-TT-077-03 | `e2e/site/tests/board.spec.ts`, `e2e/site/tests/demo.spec.ts` | REQ-TT-077-03 |
| TEST-TT-077-04 | `e2e/site/tests/board.spec.ts`, `e2e/site/tests/demo.spec.ts` | REQ-TT-077-04 |
| TEST-TT-077-05 | `e2e/site/tests/board.spec.ts`, `e2e/site/tests/demo.spec.ts` | REQ-TT-077-05 |
| TEST-TT-077-06 | `e2e/site/tests/script.spec.ts`, `e2e/site/tests/demo.spec.ts` | REQ-TT-077-06 |
| TEST-TT-077-07 | `e2e/site/tests/themes.spec.ts` | REQ-TT-077-07 |
| TEST-TT-077-08 | `e2e/site/tests/privacy.spec.ts` | REQ-TT-077-08 |
| TEST-TT-077-09 | `e2e/site/tests/privacy.spec.ts` | REQ-TT-077-09 |
| TEST-TT-077-10 | `e2e/site/tests/subpath.spec.ts` | REQ-TT-077-10 |
| TEST-TT-077-11 | `e2e/site/tests/a11y.spec.ts`, `e2e/site/tests/themes.spec.ts` | REQ-TT-077-11 |
| TEST-TT-077-12 | `e2e/site/tests/a11y.spec.ts` | REQ-TT-077-12 |
| TEST-TT-077-13 | `e2e/site/tests/page.spec.ts` | REQ-TT-077-13 |
| TEST-TT-077-14 | `e2e/site/tests/page.spec.ts` (build output), `make e2e` | REQ-TT-077-14 |
