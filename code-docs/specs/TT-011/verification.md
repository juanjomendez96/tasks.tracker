---
title: "Verification: TT-011"
summary: "Which test verified which requirement of TT-011, with commit, date and result."
type: "spec"
status: "draft"
tags: ["spec", "tt-011"]
aliases: ["TT-011"]
related: []
updated: 2026-11-03
---

# Verification: TT-011

_One row per test run that counts as evidence. Result is `pass` or `fail`. Record the commit the run was made on._

Runs on commit 2e4f19d on the `tt-011` stack (UI :5179, API :8006, DB :5438): backend pytest (260 passed; 36 of them are
the new TT-011 tests in test_canvas.py, test_canvas_roles.py and the migration test in test_migration.py), host unittest
(35 passed), Playwright (67 passed, run twice in a row with the same result; 11 of them are in canvas.spec.ts), ruff format
and check, tsc (frontend and e2e) and `alembic check` ("No new upgrade operations detected") all clean.
Migration 0012 was rehearsed after a `pg_dump` of the dev database (md5 of the comment rows equal at head, after downgrade
to 0011 and after upgrade again) and by TEST-TT-011-22 and TEST-TT-011-15 on a scratch database.

Measurements (REQ-TT-011-28, local Docker dev stack with the Vite dev server, not a production build): 300 notes seeded
through the API; the browser test measures from navigation start to the 300th note in the DOM (about 0.7 s, limit 2 s)
and from the pointer press to the first drag transform (about 25 ms, limit 100 ms). The first build of the canvas measured
126 ms for the drag start: every card re-rendered on each press because the context value changed on every render.
It was fixed by memoising the context value.

Deviations from the wording of the requirements, for the maintainer:
- REQ-TT-011-13 says remote moves use "the `animate` motion token". `theme.css` only had keyframe tokens (`animate-*`),
  which do not suit a position change, so a new `--glide` token and `.glide` class (a `left`/`top` transition) were added;
  the existing reduce block turns it off (REQ-TT-011-29).
- REQ-TT-011-17 says "each note shows its user": notes show "User" or "Claude" only, because `author` stores just those
  two values (design.md).
- REQ-TT-011-26 and A-1: the MCP identity is the owner of the personal token, with that person's role (TT-007), not a
  separate `claude` user with the editor role everywhere.
- REQ-TT-011-11 says the new note opens for editing: it is created with the text "New note" because the server refuses empty text (REQ-TT-011-02).
- A 422 body no longer contains each error's `input` (scope.md, decisions 9).

| Test | Requirement | Command | Commit | Date | Result |
|---|---|---|---|---|---|
| TEST-TT-011-01 | REQ-TT-011-01 | `make test` (pytest, real Postgres): test_canvas.py | 2e4f19d | 2026-11-03 | pass |
| TEST-TT-011-01 | REQ-TT-011-24 | `make test` (pytest, real Postgres): test_canvas.py | 2e4f19d | 2026-11-03 | pass |
| TEST-TT-011-02 | REQ-TT-011-02 | `make test` (pytest, real Postgres): test_canvas.py | 2e4f19d | 2026-11-03 | pass |
| TEST-TT-011-02 | REQ-TT-011-04 | `make test` (pytest, real Postgres): test_canvas.py | 2e4f19d | 2026-11-03 | pass |
| TEST-TT-011-03 | REQ-TT-011-03 | `make test` (pytest, real Postgres): test_canvas.py | 2e4f19d | 2026-11-03 | pass |
| TEST-TT-011-03 | REQ-TT-011-27 | `make test` (pytest, real Postgres): test_canvas.py | 2e4f19d | 2026-11-03 | pass |
| TEST-TT-011-04 | REQ-TT-011-04 | `make test` (pytest, real Postgres): test_canvas.py | 2e4f19d | 2026-11-03 | pass |
| TEST-TT-011-05 | REQ-TT-011-05 | `make test` (pytest, real Postgres): test_canvas.py | 2e4f19d | 2026-11-03 | pass |
| TEST-TT-011-06 | REQ-TT-011-06 | `make test` (pytest, real Postgres): test_canvas.py | 2e4f19d | 2026-11-03 | pass |
| TEST-TT-011-06 | REQ-TT-011-09 | `make test` (pytest, real Postgres): test_canvas.py | 2e4f19d | 2026-11-03 | pass |
| TEST-TT-011-07 | REQ-TT-011-07 | `make test` (pytest, real Postgres): test_canvas.py | 2e4f19d | 2026-11-03 | pass |
| TEST-TT-011-08 | REQ-TT-011-08 | `make test` (pytest, real Postgres): test_canvas.py | 2e4f19d | 2026-11-03 | pass |
| TEST-TT-011-08 | REQ-TT-011-31 | `make test` (pytest, real Postgres): test_canvas.py | 2e4f19d | 2026-11-03 | pass |
| TEST-TT-011-09 | REQ-TT-011-14 | `make test` (pytest, real Postgres): test_canvas.py | 2e4f19d | 2026-11-03 | pass |
| TEST-TT-011-10 | REQ-TT-011-15 | `make test` (pytest, real Postgres): test_canvas.py | 2e4f19d | 2026-11-03 | pass |
| TEST-TT-011-10 | REQ-TT-011-31 | `make test` (pytest, real Postgres): test_canvas.py | 2e4f19d | 2026-11-03 | pass |
| TEST-TT-011-11 | REQ-TT-011-16 | `make test` (pytest, real Postgres): test_canvas.py | 2e4f19d | 2026-11-03 | pass |
| TEST-TT-011-12 | REQ-TT-011-17 | `make test` (pytest, real Postgres): test_canvas_roles.py | 2e4f19d | 2026-11-03 | pass |
| TEST-TT-011-13 | REQ-TT-011-18 | `make test` (pytest, real Postgres): test_canvas.py | 2e4f19d | 2026-11-03 | pass |
| TEST-TT-011-13 | REQ-TT-011-27 | `make test` (pytest, real Postgres): test_canvas.py | 2e4f19d | 2026-11-03 | pass |
| TEST-TT-011-14 | REQ-TT-011-19 | `make test` (pytest, real Postgres): test_canvas.py | 2e4f19d | 2026-11-03 | pass |
| TEST-TT-011-15 | REQ-TT-011-20 | `make test` (pytest, real Postgres): test_migration.py | 2e4f19d | 2026-11-03 | pass |
| TEST-TT-011-16 | REQ-TT-011-21 | `make test` (pytest, real Postgres): test_canvas_roles.py | 2e4f19d | 2026-11-03 | pass |
| TEST-TT-011-16 | REQ-TT-011-23 | `make test` (pytest, real Postgres): test_canvas_roles.py | 2e4f19d | 2026-11-03 | pass |
| TEST-TT-011-17 | REQ-TT-011-22 | `make test` (pytest, real Postgres): test_canvas_roles.py | 2e4f19d | 2026-11-03 | pass |
| TEST-TT-011-17 | REQ-TT-011-31 | `make test` (pytest, real Postgres): test_canvas_roles.py | 2e4f19d | 2026-11-03 | pass |
| TEST-TT-011-18 | REQ-TT-011-23 | `make test` (pytest, real Postgres): test_canvas_roles.py | 2e4f19d | 2026-11-03 | pass |
| TEST-TT-011-18 | REQ-TT-011-24 | `make test` (pytest, real Postgres): test_canvas_roles.py | 2e4f19d | 2026-11-03 | pass |
| TEST-TT-011-19 | REQ-TT-011-25 | `make test` (pytest, real Postgres): test_canvas_roles.py | 2e4f19d | 2026-11-03 | pass |
| TEST-TT-011-20 | REQ-TT-011-12 | `make test` (pytest, real Postgres): test_canvas.py | 2e4f19d | 2026-11-03 | pass |
| TEST-TT-011-21 | REQ-TT-011-26 | `make test` (pytest, real Postgres): test_canvas_roles.py | 2e4f19d | 2026-11-03 | pass |
| TEST-TT-011-22 | REQ-TT-011-32 | `make test` (pytest, real Postgres): test_migration.py | 2e4f19d | 2026-11-03 | pass |
| TEST-TT-011-23 | REQ-TT-011-01 | `make e2e` (Playwright): canvas.spec.ts | 2e4f19d | 2026-11-03 | pass |
| TEST-TT-011-23 | REQ-TT-011-03 | `make e2e` (Playwright): canvas.spec.ts | 2e4f19d | 2026-11-03 | pass |
| TEST-TT-011-23 | REQ-TT-011-04 | `make e2e` (Playwright): canvas.spec.ts | 2e4f19d | 2026-11-03 | pass |
| TEST-TT-011-23 | REQ-TT-011-05 | `make e2e` (Playwright): canvas.spec.ts | 2e4f19d | 2026-11-03 | pass |
| TEST-TT-011-24 | REQ-TT-011-10 | `make e2e` (Playwright): canvas.spec.ts | 2e4f19d | 2026-11-03 | pass |
| TEST-TT-011-24 | REQ-TT-011-11 | `make e2e` (Playwright): canvas.spec.ts | 2e4f19d | 2026-11-03 | pass |
| TEST-TT-011-25 | REQ-TT-011-06 | `make e2e` (Playwright): canvas.spec.ts | 2e4f19d | 2026-11-03 | pass |
| TEST-TT-011-25 | REQ-TT-011-07 | `make e2e` (Playwright): canvas.spec.ts | 2e4f19d | 2026-11-03 | pass |
| TEST-TT-011-25 | REQ-TT-011-08 | `make e2e` (Playwright): canvas.spec.ts | 2e4f19d | 2026-11-03 | pass |
| TEST-TT-011-26 | REQ-TT-011-12 | `make e2e` (Playwright): canvas.spec.ts | 2e4f19d | 2026-11-03 | pass |
| TEST-TT-011-26 | REQ-TT-011-13 | `make e2e` (Playwright): canvas.spec.ts | 2e4f19d | 2026-11-03 | pass |
| TEST-TT-011-27 | REQ-TT-011-14 | `make e2e` (Playwright): canvas.spec.ts | 2e4f19d | 2026-11-03 | pass |
| TEST-TT-011-27 | REQ-TT-011-15 | `make e2e` (Playwright): canvas.spec.ts | 2e4f19d | 2026-11-03 | pass |
| TEST-TT-011-27 | REQ-TT-011-16 | `make e2e` (Playwright): canvas.spec.ts | 2e4f19d | 2026-11-03 | pass |
| TEST-TT-011-28 | REQ-TT-011-17 | `make e2e` (Playwright): canvas.spec.ts | 2e4f19d | 2026-11-03 | pass |
| TEST-TT-011-29 | REQ-TT-011-18 | `make e2e` (Playwright): canvas.spec.ts | 2e4f19d | 2026-11-03 | pass |
| TEST-TT-011-30 | REQ-TT-011-21 | `make e2e` (Playwright): canvas.spec.ts | 2e4f19d | 2026-11-03 | pass |
| TEST-TT-011-30 | REQ-TT-011-22 | `make e2e` (Playwright): canvas.spec.ts | 2e4f19d | 2026-11-03 | pass |
| TEST-TT-011-30 | REQ-TT-011-23 | `make e2e` (Playwright): canvas.spec.ts | 2e4f19d | 2026-11-03 | pass |
| TEST-TT-011-31 | REQ-TT-011-28 | `make e2e` (Playwright): canvas.spec.ts | 2e4f19d | 2026-11-03 | pass |
| TEST-TT-011-32 | REQ-TT-011-29 | `make e2e` (Playwright): canvas.spec.ts | 2e4f19d | 2026-11-03 | pass |
| TEST-TT-011-33 | REQ-TT-011-30 | `make e2e` (Playwright): canvas.spec.ts | 2e4f19d | 2026-11-03 | pass |
| TEST-TT-011-33 | REQ-TT-011-30 | `make test` (pytest, real Postgres): test_canvas.py | 2e4f19d | 2026-11-03 | pass |

## Independent review
Not done: no reviewer agent was run overnight. To review: `services/canvas.py` (the group move and its range check, the
two-commit conversions, the role checks), the role branches of `services/comments.py`, the pointer handling and the
actions context in `features/canvas/CanvasPage.tsx`, and migration 0012 with its downgrade guard.

## Release review (G4)
- **Approved by (role):** <filled in by a human>
- **Signature / QMS record:** <reference to the signed record in the QMS; never filled in by Claude>
