---
title: "Verification: TT-078"
summary: "Which test verified which requirement of TT-078, with commit, date and result."
type: "spec"
status: "done"
tags: ["spec", "tt-078"]
aliases: ["TT-078"]
related: []
updated: 2026-11-23
---

# Verification: TT-078

_One row per test run that counts as evidence. Result is `pass` or `fail`. Record the commit the run was made on._

| Test | Requirement | Command | Commit | Date | Result |
|---|---|---|---|---|---|
| TEST-TT-078-01 | REQ-TT-078-01 | `make check` (e2e `tests/user-menu.spec.ts`; evidence `tt078-menu-administration` looked at) | b66206d | 2026-11-23 | pass |
| TEST-TT-078-02 | REQ-TT-078-01 | `make check` (e2e `tests/search.spec.ts`) | b66206d | 2026-11-23 | pass |
| TEST-TT-078-03 | REQ-TT-078-02 | `make check` (e2e `tests/users.spec.ts`; evidence `tt078-administration-page` looked at) | b66206d | 2026-11-23 | pass |

`make check` on b66206d: pytest 624 passed, ruff and `alembic check` clean, typecheck and build clean, unit 166 OK,
Playwright 315 passed (app) and 99 passed (site), none failed.

## Independent review
Self-review by the building agent over the whole diff (no separate reviewer agent).

## Release review (G4)
G4 approved by the maintainer in advance ("go full automatic, it is a small change", 2026-11-23); see log.md.
