---
title: "Tasks: TT-022"
summary: "The ordered build tasks of TT-022, each with its requirements and tests."
type: "spec"
status: "done"
tags: ["spec", "tt-022"]
aliases: ["TT-022"]
related: []
updated: 2026-11-03
---

# Tasks: TT-022

_Ordered; one red-green-refactor cycle and one commit each. Status: all tasks done; G4 pending. Can be built in parallel with TT-017..TT-020/TT-024; tabs that merge after it add their own `kind` and `ExportMenu` items._

| # | Task | Requirements | Tests | Status |
|---|---|---|---|---|
| 1 | `to_csv`: BOM, CRLF, quoting, ISO dates, formula-safe cells | REQ-TT-022-03, REQ-TT-022-04 | TEST-TT-022-03, TEST-TT-022-04 | done |
| 2 | `analytics_csv` for every drill-down kind, file name, security event; route | REQ-TT-022-01, REQ-TT-022-02, REQ-TT-022-05, REQ-TT-022-08 | TEST-TT-022-01, TEST-TT-022-02, TEST-TT-022-05, TEST-TT-022-08 | done |
| 3 | `ExportMenu` on the existing tabs | REQ-TT-022-06 | TEST-TT-022-06 | done |
| 4 | Print stylesheet and print header | REQ-TT-022-07 | TEST-TT-022-07 | done |
| 5 | Docs: README Analytics, CLAUDE.md (every new tab adds `ExportMenu` and an export `kind`) | all (documentation) | none (trace check) | done |

## Test plan
| Test | Kind | Verifies |
|---|---|---|
| TEST-TT-022-01 | pytest | REQ-TT-022-01: rows equal `tasks_for` for each kind and filter set |
| TEST-TT-022-02 | pytest | REQ-TT-022-02: 403 editor/reviewer/auditor, 404 outsider |
| TEST-TT-022-03 | pytest | REQ-TT-022-03: formula prefixes, numbers untouched |
| TEST-TT-022-04 | pytest | REQ-TT-022-04: BOM, CRLF, round-trip of commas, quotes, newlines, accents |
| TEST-TT-022-05 | pytest | REQ-TT-022-05: file name and Content-Disposition |
| TEST-TT-022-06 | e2e | REQ-TT-022-06: menu on each tab; download matches the drill-down count |
| TEST-TT-022-07 | e2e | REQ-TT-022-07: `emulateMedia({ media: "print" })` hides sidebar/controls, shows the header; screenshot |
| TEST-TT-022-08 | pytest | REQ-TT-022-08: one security event, ids and filters only |
