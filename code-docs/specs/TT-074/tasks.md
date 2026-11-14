---
title: "TT-074 tasks"
summary: "The ordered build tasks of TT-074: drift tests first, then the move, the generated reference, the pages, the screenshots and the README."
type: "spec"
status: "done"
tags: ["spec", "tt-074"]
aliases: ["TT-074"]
related: []
updated: 2026-11-14
---

# Tasks: TT-074

| # | Task | Requirements | Tests | Status |
|---|---|---|---|---|
| 1 | Drift tests written first and seen failing: frontmatter, module pages, links, README, license, screenshots, docs-only paths | REQ-TT-074-01, 02, 03, 05, 07, 09, 10, 11 | TEST-TT-074-01, 02, 03, 05, 07, 09, 10, 11 | done |
| 2 | `git mv docs code-docs`, `git mv specs code-docs/specs`; references, scripts and tests updated; `changes.py` knows `code-docs/` | REQ-TT-074-06, 07 | TEST-TT-074-06, 07 | done |
| 3 | `backend/app/rest_docs.py`, `make docs-rest`, `code-docs/api/rest.md`, the drift test | REQ-TT-074-04 | TEST-TT-074-04 | done |
| 4 | Frontmatter on every existing file (metadata only) | REQ-TT-074-01, 02 | TEST-TT-074-01, 02 | done |
| 5 | Module pages: one per service and per frontend feature folder | REQ-TT-074-03 | TEST-TT-074-03 | done |
| 6 | Twenty feature guides, the three diagrams, the index, `.obsidian` ignored | REQ-TT-074-12, 13, 14 | TEST-TT-074-12, 13, 14 | done |
| 7 | `make screenshots`, the demo project and the images | REQ-TT-074-11 | TEST-TT-074-11 | done |
| 8 | README landing page and LICENSE | REQ-TT-074-09, 10 | TEST-TT-074-09, 10 | done |
| 9 | Makefile `trace` and `trace-matrix` with `--docs-dir code-docs`; the trace test | REQ-TT-074-08 | TEST-TT-074-08 | done |
| 10 | Reviewer pass, `make check` | all | all | done |
