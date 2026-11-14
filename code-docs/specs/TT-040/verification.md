---
title: "Verification: TT-040"
summary: "Which test verified which requirement of TT-040, with commit, date and result."
type: "spec"
status: "done"
tags: ["spec", "tt-040"]
aliases: ["TT-040"]
related: []
updated: 2026-11-07
---

# Verification: TT-040

_One row per test run that counts as evidence. Result is `pass` or `fail`. Record the commit the run was made on._

Red first:
- `backend/tests/test_preferences.py` before the routes existed: 4 of 5 failed (404 on `/api/me/preferences`);
  the 401 test passed already (default deny), as expected.
- `tests/test_theme_contrast.py` before the presets: failed (only studio, night, drafting; no `lib/theme.ts`).
- `e2e/tests/themes.spec.ts` before the menu: 5 of 5 failed (no "Account and theme" button).
- The rail test's "menu does not move" check failed with peek unpaused (menu jumped from x 60 to 12), then
  passed with the fix in `usePeek`.

Full suite on f1b5531 (2026-11-07): `make check` on stack `tt-040` (pytest 435 passed; ruff check and
format; alembic check clean; typecheck and build; unittest 110 OK; Playwright 150 passed, including the
updated `sign-in.spec.ts`, `users.spec.ts` and the unchanged `sidebar.spec.ts`).

Evidence, looked at: `e2e/evidence/user-menu.png`, `user-menu-rail.png`, `board-forest-dark.png` and
`board-<preset>-<light|dark>.png` for contrast, warm, forest, ocean and mono.

| Test | Requirement | Command | Commit | Date | Result |
|---|---|---|---|---|---|
| TEST-TT-040-01 | REQ-TT-040-01 | `make e2e` inside `make check` (150 passed, ports 6373/9200) | f1b5531 | 2026-11-07 | pass |
| TEST-TT-040-02 | REQ-TT-040-02 | `make e2e` inside `make check` | f1b5531 | 2026-11-07 | pass |
| TEST-TT-040-03 | REQ-TT-040-03 | `make e2e` inside `make check` | f1b5531 | 2026-11-07 | pass |
| TEST-TT-040-04 | REQ-TT-040-04 | `make unit` inside `make check` (110 OK) | f1b5531 | 2026-11-07 | pass |
| TEST-TT-040-05 | REQ-TT-040-05 | `make test` inside `make check` (435 passed) | f1b5531 | 2026-11-07 | pass |
| TEST-TT-040-06 | REQ-TT-040-06 | `make test` inside `make check` (435 passed) | f1b5531 | 2026-11-07 | pass |
| TEST-TT-040-07 | REQ-TT-040-07 | `make test` inside `make check` (+ `test_permissions.py`, `test_mcp_coverage.py`) | f1b5531 | 2026-11-07 | pass |
| TEST-TT-040-08 | REQ-TT-040-08 | `make e2e` inside `make check` | f1b5531 | 2026-11-07 | pass |
| TEST-TT-040-09 | REQ-TT-040-09 | `make e2e` inside `make check` | f1b5531 | 2026-11-07 | pass |

## Independent review
Self-review by the building agent; no independent reviewer ran. Findings:
- Peek and the menu fought: the Radix portal is the aside's React child, so hovering the menu started a
  peek, the sidebar expanded and the menu flipped from the right of the rail to above the trigger. Fixed
  (peek paused while the menu is open) and covered by the rail test.
- Radix moves roving focus in a `setTimeout`; key presses faster than that are dropped. The test waits for
  each step; real typing is not affected.
- A failed `PATCH` keeps the choice in this browser (cache) without telling the person; the account keeps
  its last value. Accepted for a display preference.
- Project accent and priority colours are outside the contrast test (they are set per project); the
  board screenshots in every new preset were looked at and read fine.
- Analytics and Roadmap read the same tokens; they were not screenshotted per preset (not run by hand).

## Release review (G4)
- **Approved by (role):** <filled in by a human>
- **Signature / QMS record:** <reference to the signed record in the QMS; never filled in by Claude>
