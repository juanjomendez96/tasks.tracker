---
title: "Verification: TT-046"
summary: "Which test verified which requirement of TT-046, with commit, date and result."
type: "spec"
status: "done"
tags: ["spec", "tt-046"]
aliases: ["TT-046"]
related: []
updated: 2026-11-07
---

# Verification: TT-046

_One row per test run that counts as evidence. Result is `pass` or `fail`. Record the commit the run was made on._

Red first (2026-11-07): `backend/tests/test_search.py` failed with no `/api/search` route (401/404 answers)
and `tasks.search_vector` missing; `e2e/tests/search.spec.ts` failed at the missing Tasks rows, Recent,
Pages and My work entries (5 of 5).

Full suite on 6d3f3bc (2026-11-07, before rebasing on origin/main 05da88d): `make check` on stack `tt-046`:
pytest 463 passed; ruff clean; `alembic check` clean; typecheck and build; unittest 124 OK; Playwright 157
passed, 2 failed in `themes.spec.ts` (theme preset timing under parallel load; the file passed 5/5 alone
and the whole suite passed 162/162 on the rerun).

After the rebase on origin/main (3739960): pytest 465 passed, ruff clean, `alembic check` clean,
typecheck clean, unittest 124 OK, Playwright 163 passed.
After the rebase on origin/main 104cda9 (TT-047, migration 0019; 0020 now revises 0019): the stack was
upgraded 0018 → 0019 → 0020, `alembic check` clean, pytest 472 passed, ruff clean; the pre-push hook ran
the whole browser suite on the pushed commit.

| Test | Requirement | Command | Commit | Date | Result |
|---|---|---|---|---|---|
| TEST-TT-046-01 | REQ-TT-046-01 | `make test` (465 passed, `backend/tests/test_search.py`) | 3739960 | 2026-11-07 | pass |
| TEST-TT-046-02 | REQ-TT-046-02 | `make test` (465 passed, `backend/tests/test_search.py`) | 3739960 | 2026-11-07 | pass |
| TEST-TT-046-03 | REQ-TT-046-03 | `make test` (465 passed, `backend/tests/test_search.py`) | 3739960 | 2026-11-07 | pass |
| TEST-TT-046-04 | REQ-TT-046-04 | `make test` (465 passed, `backend/tests/test_search.py`) | 3739960 | 2026-11-07 | pass |
| TEST-TT-046-05 | REQ-TT-046-05 | `make test` (465 passed, `backend/tests/test_search.py`) | 3739960 | 2026-11-07 | pass |
| TEST-TT-046-06 | REQ-TT-046-06 | `make test` (465 passed, `backend/tests/test_search.py`) | 3739960 | 2026-11-07 | pass |
| TEST-TT-046-07 | REQ-TT-046-07 | `make e2e` (163 passed, `e2e/tests/search.spec.ts`) | 3739960 | 2026-11-07 | pass |
| TEST-TT-046-08 | REQ-TT-046-08 | `make e2e` (163 passed, `e2e/tests/search.spec.ts`) | 3739960 | 2026-11-07 | pass |
| TEST-TT-046-09 | REQ-TT-046-09 | `make e2e` (163 passed, `e2e/tests/search.spec.ts`) | 3739960 | 2026-11-07 | pass |

## Independent review
Self-review by the building agent; no independent reviewer ran. Findings:
- The title `ILIKE` fallback is not indexed (RISK-TT-046-04): fine for a few thousand tasks; a trigram index would need `pg_trgm` (D1, out of scope).
- `tt031` changes `key_condition` for every caller (MCP `get_task`, board filter, link picker); accepted (D12).
- A project hint `personal` makes the caller's personal project on first use, as every other `personal` reference does. Accepted.
- Recent entries are not revalidated (RISK-TT-046-03 residual). Accepted.
- The palette test helper presses ⌘K again when the first press is missed while the first page load redirects; the shortcut itself is unchanged from before this change.

## Release review (G4)
- **Approved by (role):** <filled in by a human>
- **Signature / QMS record:** <reference to the signed record in the QMS; never filled in by Claude>
