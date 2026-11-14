---
title: "Verification: TT-056"
summary: "Which test verified which requirement of TT-056, with commit, date and result."
type: "spec"
status: "done"
tags: ["spec", "tt-056"]
aliases: ["TT-056"]
related: []
updated: 2026-11-07
---

# Verification: TT-056

_One row per test run that counts as evidence. Result is `pass` or `fail`. Record the commit the run was made on._

| Test | Requirement | Command | Commit | Date | Result |
|---|---|---|---|---|---|
| TEST-TT-056-01 | REQ-TT-056-01 | `make check` (backend `tests/test_column_rules.py`) | 2fc6efd | 2026-11-07 | pass |
| TEST-TT-056-02 | REQ-TT-056-02 | `make check` (backend `tests/test_column_rules.py`) | 2fc6efd | 2026-11-07 | pass |
| TEST-TT-056-03 | REQ-TT-056-03 | `make check` (backend `tests/test_column_rules.py`) | 2fc6efd | 2026-11-07 | pass |
| TEST-TT-056-04 | REQ-TT-056-04 | `make check` (backend `tests/test_column_rules.py`) | 2fc6efd | 2026-11-07 | pass |
| TEST-TT-056-05 | REQ-TT-056-05 | `make check` (backend `tests/test_column_rules.py`, REST and MCP) | 2fc6efd | 2026-11-07 | pass |
| TEST-TT-056-06 | REQ-TT-056-06 | `make check` (backend, rule 1) | 2fc6efd | 2026-11-07 | pass |
| TEST-TT-056-07 | REQ-TT-056-07 | `make check` (backend, rule 2) | 2fc6efd | 2026-11-07 | pass |
| TEST-TT-056-08 | REQ-TT-056-08 | `make check` (backend, rule 3) | 2fc6efd | 2026-11-07 | pass |
| TEST-TT-056-09 | REQ-TT-056-09 | `make check` (backend, rule 4) | 2fc6efd | 2026-11-07 | pass |
| TEST-TT-056-10 | REQ-TT-056-10 | `make check` (backend, rule 5) | 2fc6efd | 2026-11-07 | pass |
| TEST-TT-056-11 | REQ-TT-056-11 | `make check` (backend, rule 6) | 2fc6efd | 2026-11-07 | pass |
| TEST-TT-056-12 | REQ-TT-056-12 | `make check` (backend, rule 7) | 2fc6efd | 2026-11-07 | pass |
| TEST-TT-056-13 | REQ-TT-056-13 | `make check` (backend, rule 8) | 2fc6efd | 2026-11-07 | pass |
| TEST-TT-056-14 | REQ-TT-056-14 | `make check` (backend, rule 9) | 2fc6efd | 2026-11-07 | pass |
| TEST-TT-056-15 | REQ-TT-056-15 | `make check` (backend, rule 10) | 2fc6efd | 2026-11-07 | pass |
| TEST-TT-056-16 | REQ-TT-056-16 | `make check` (backend, rule 11) | 2fc6efd | 2026-11-07 | pass |
| TEST-TT-056-17 | REQ-TT-056-17 | `make check` (backend, rule 12) | 2fc6efd | 2026-11-07 | pass |
| TEST-TT-056-18 | REQ-TT-056-18 | `make check` (backend, rule 13) | 2fc6efd | 2026-11-07 | pass |
| TEST-TT-056-19 | REQ-TT-056-19 | `make check` (backend, rule 14) | 2fc6efd | 2026-11-07 | pass |
| TEST-TT-056-20 | REQ-TT-056-20 | `make check` (backend, rule 15) | 2fc6efd | 2026-11-07 | pass |
| TEST-TT-056-21 | REQ-TT-056-21 | `make check` (backend, rule 16) | 2fc6efd | 2026-11-07 | pass |
| TEST-TT-056-22 | REQ-TT-056-22 | `make check` (backend, rule 17) | 2fc6efd | 2026-11-07 | pass |
| TEST-TT-056-23 | REQ-TT-056-23 | `make check` (backend, rule 18, REST and MCP) | 2fc6efd | 2026-11-07 | pass |
| TEST-TT-056-24 | REQ-TT-056-24 | `make check` (backend, rule 19, REST and MCP) | 2fc6efd | 2026-11-07 | pass |
| TEST-TT-056-25 | REQ-TT-056-25 | `make check` (backend `tests/test_column_rules.py`) | 2fc6efd | 2026-11-07 | pass |
| TEST-TT-056-26 | REQ-TT-056-26 | `make check` (backend `tests/test_column_rules.py`, MCP; `tests/test_mcp_coverage.py`) | 2fc6efd | 2026-11-07 | pass |
| TEST-TT-056-27 | REQ-TT-056-27 | `make check` (e2e `tests/column-rules.spec.ts`; unit `tests/test_column_rules_ids.py`) | 2fc6efd | 2026-11-07 | pass |
| TEST-TT-056-28 | REQ-TT-056-28 | `make check` (e2e `tests/column-rules.spec.ts`) | 2fc6efd | 2026-11-07 | pass |
| TEST-TT-056-29 | REQ-TT-056-29 | `make check` (e2e `tests/phone/column-rules.spec.ts`) | 2fc6efd | 2026-11-07 | pass |

## Independent review
Self-review by the building agent over the whole diff (no separate reviewer agent):
- Every way into a column goes through `tasks.create_task` or `tasks.move_task`, which call `column_rules.check`; promote idea and note → task use `create_task` (RISK-TT-056-01). Column and board deletion relocate without the check, by design (D8).
- `refused` and the move check share `unmet()` and the same facts; the UI only reads `refused` and shows the server's message on a 422 (RISK-TT-056-02).
- Only `PUT /boards/{id}/rules` changes rules, behind `administer`; no MCP tool or argument takes rules (RISK-TT-056-03).
- Found while reviewing: comment events did not refresh the board, so a comment would not lift the comment rule's refusal until the next refetch; `lib/sse.ts` now refreshes `board` on comment events (f27cec6).
- Found by the first `make check`: the "Hard WIP limit" switch made the dialog's "WIP limit" label ambiguous for two existing tests; renamed "Hard limit" (2fc6efd).

## Release review (G4)
Approved by the main session on the maintainer's behalf (delegation, 2026-11-07); see log.md.
