---
title: "Verification: TT-064"
summary: "Which test verified which requirement of TT-064, with commit, date and result."
type: "spec"
status: "done"
tags: ["spec", "tt-064"]
aliases: ["TT-064"]
related: []
updated: 2026-11-07
---

# Verification: TT-064

_One row per test run that counts as evidence. Result is `pass` or `fail`. Record the commit the run was made on._

| Test | Requirement | Command | Commit | Date | Result |
|---|---|---|---|---|---|
| TEST-TT-064-01 | REQ-TT-064-01 | `make check` (backend `tests/test_home.py`) | fac63d5 | 2026-11-07 | pass |
| TEST-TT-064-02 | REQ-TT-064-02 | `make check` (backend `tests/test_home.py`) | fac63d5 | 2026-11-07 | pass |
| TEST-TT-064-03 | REQ-TT-064-03 | `make check` (e2e `tests/home.spec.ts`) | fac63d5 | 2026-11-07 | pass |
| TEST-TT-064-04 | REQ-TT-064-04 | `make check` (backend `tests/test_home.py`) | fac63d5 | 2026-11-07 | pass |
| TEST-TT-064-05 | REQ-TT-064-05 | `make check` (backend `tests/test_home.py`) | fac63d5 | 2026-11-07 | pass |
| TEST-TT-064-06 | REQ-TT-064-06 | `make check` (backend `tests/test_home.py`) | fac63d5 | 2026-11-07 | pass |
| TEST-TT-064-07 | REQ-TT-064-07 | `make check` (backend `tests/test_home.py`) | fac63d5 | 2026-11-07 | pass |
| TEST-TT-064-08 | REQ-TT-064-08 | `make check` (backend `tests/test_home.py`) | fac63d5 | 2026-11-07 | pass |
| TEST-TT-064-09 | REQ-TT-064-09 | `make check` (backend `tests/test_home.py`, MCP) | fac63d5 | 2026-11-07 | pass |
| TEST-TT-064-10 | REQ-TT-064-10 | `make check` (e2e `tests/home.spec.ts`) | fac63d5 | 2026-11-07 | pass |
| TEST-TT-064-11 | REQ-TT-064-11 | `make check` (e2e `tests/home.spec.ts`, `tests/user-menu.spec.ts`) | fac63d5 | 2026-11-07 | pass |
| TEST-TT-064-12 | REQ-TT-064-12 | `make check` (e2e `tests/home.spec.ts`) | fac63d5 | 2026-11-07 | pass |
| TEST-TT-064-13 | REQ-TT-064-13 | `make check` (e2e `tests/phone/flows.spec.ts`) | fac63d5 | 2026-11-07 | pass |
| TEST-TT-064-14 | REQ-TT-064-14 | `make check` (e2e `tests/phone/home.spec.ts`, `tests/phone/pages.spec.ts`) | fac63d5 | 2026-11-07 | pass |

`make check` on fac63d5 (rebased on origin/main 6d04266): pytest 528 passed, ruff and `alembic check` clean,
typecheck and build clean, unit tests 136 OK, Playwright 234 passed.

## Seen failing first
- TEST-TT-064-01, -04 to -09: no route (8 failed); TEST-TT-064-02: `refused` empty on `GET /api/me/tasks`.
- TEST-TT-064-03, -10 to -12, -14: no Home page, the My work sidebar entry and no redirect (5 failed).
- TEST-TT-064-13 was changed together with the page: the old "No projects yet" heading it replaced.

## Independent review
This is a self-review by the building agent over the whole diff. No separate reviewer agent was used.
- Every Home query goes through `permissions.visible_clause` (`my_work`, the changes) or `projects.list_projects`, and the cards also need a membership row. So personal projects stay the owner's only (ADR-0012), and losing a project clears it from Home at once (RISK-TT-064-01).
- Admin numbers come from `analytics._context`, which runs `admin_or_404`, and are only asked for when `my_role == "admin"`. The test compares them with `GET /analytics` (RISK-TT-064-02, -03).
- `record_visit` is one `UPDATE … SET preferences = preferences || …` for channel `ui` only. MCP and tokens are tested not to record a visit (RISK-TT-064-04).
- `/me` keeps its query through `MeRedirect` (RISK-TT-064-05).
- Found while building:
  - `cast('{}', JSONB)` was bound as a JSON string and produced an array. It is now `jsonb_build_object()`.
  - The ⌘K test first used a seed project named "home", which filled the palette's page slots. It was renamed.

## Release review (G4)
Approved by the main session on the maintainer's behalf (delegation, 2026-11-07); see log.md.
