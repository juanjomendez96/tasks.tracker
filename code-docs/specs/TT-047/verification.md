---
title: "Verification: TT-047"
summary: "Which test verified which requirement of TT-047, with commit, date and result."
type: "spec"
status: "done"
tags: ["spec", "tt-047"]
aliases: ["TT-047"]
related: []
updated: 2026-11-07
---

# Verification: TT-047

_One row per test run that counts as evidence. Result is `pass` or `fail`. Record the commit the run was made on._

| Test | Requirement | Command | Commit | Date | Result |
|---|---|---|---|---|---|
| TEST-TT-047-01 | REQ-TT-047-01 | `make check` (backend `tests/test_idea_inventor.py`) | 7f53c38 | 2026-11-07 | pass |
| TEST-TT-047-02 | REQ-TT-047-02 | `make check` (backend `tests/test_idea_inventor.py`) | 7f53c38 | 2026-11-07 | pass |
| TEST-TT-047-03 | REQ-TT-047-03 | `make check` (backend `tests/test_idea_inventor.py`); `make test` again on 10a16a1 (463 passed) | 10a16a1 | 2026-11-07 | pass |
| TEST-TT-047-04 | REQ-TT-047-04 | `make check` (backend `tests/test_idea_inventor.py`) | 7f53c38 | 2026-11-07 | pass |
| TEST-TT-047-05 | REQ-TT-047-05 | `make check` (backend `tests/test_idea_inventor.py`) | 7f53c38 | 2026-11-07 | pass |
| TEST-TT-047-06 | REQ-TT-047-06 | `make check` (backend `tests/test_idea_inventor.py`, MCP) | 7f53c38 | 2026-11-07 | pass |
| TEST-TT-047-07 | REQ-TT-047-07 | `make check` (backend `tests/test_migration.py`); rehearsal on a restored copy of the dev DB | 7f53c38 | 2026-11-07 | pass |
| TEST-TT-047-08 | REQ-TT-047-08 | `make check` (e2e `tests/idea-inventor.spec.ts`) | 7f53c38 | 2026-11-07 | pass |

`make check` on 7f53c38: pytest 463 passed, ruff and `alembic check` clean, typecheck and build clean, unit tests 124 OK, Playwright 158 passed.

## Backfill rehearsal (RISK-TT-047-03)
`pg_dump` of the dev DB (read only, from `taskstracker-db-1`) restored into a scratch database of the tt-047 stack (its own DB dumped first). At 0018: 24 ideas, 13 with a `created` row naming a user. After `alembic upgrade head`: 13 ideas have an inventor, 0 differ from their `created` row's actor, 11 stay empty (created before accounts existed). `activity_log` (14,851 rows) checksum unchanged. Downgrade to 0018 and upgrade again: same result. The scratch database and dumps were removed afterwards.

## Independent review
Self-review by the building agent over the whole diff (no separate reviewer agent):
- Every inventor check goes through `permissions.readers()`; personal projects are decided there only (ADR-0012).
- One refusal message for unknown, disabled and non-member people, on REST and MCP (RISK-TT-047-01).
- The candidate route reads the idea through `get_idea` (404 for anyone who cannot see it) and is in the MCP coverage map as a members view.
- Found while reviewing: the first version stopped writing an `updated` row for an empty PATCH; restored in 10a16a1.

## Release review (G4)
Approved by the main session on the maintainer's behalf (delegation, 2026-11-07); see log.md.
