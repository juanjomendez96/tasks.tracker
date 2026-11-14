---
title: "Verification: TT-068"
summary: "Which test verified which requirement of TT-068, with commit, date and result."
type: "spec"
status: "done"
tags: ["spec", "tt-068"]
aliases: ["TT-068"]
related: []
updated: 2026-11-07
---

# Verification: TT-068

_One row per test run that counts as evidence. Result is `pass` or `fail`. Record the commit the run was made on._

| Test | Requirement | Command | Commit | Date | Result |
|---|---|---|---|---|---|
| TEST-TT-068-01 | REQ-TT-068-01 | `make check` (e2e `tests/home.spec.ts`) | e6b3000 | 2026-11-07 | pass |
| TEST-TT-068-02 | REQ-TT-068-02 | `make check` (e2e `tests/phone/home.spec.ts`, `tests/phone/pages.spec.ts`) | e6b3000 | 2026-11-07 | pass |
| TEST-TT-068-03 | REQ-TT-068-03 | `make check` (e2e `tests/home.spec.ts`) | e6b3000 | 2026-11-07 | pass |
| TEST-TT-068-04 | REQ-TT-068-04 | `make check` (e2e `tests/home-groups.spec.ts`, `tests/phone/home.spec.ts`) | e6b3000 | 2026-11-07 | pass |
| TEST-TT-068-05 | REQ-TT-068-05 | `make check` (e2e `tests/home-groups.spec.ts`) | e6b3000 | 2026-11-07 | pass |
| TEST-TT-068-06 | REQ-TT-068-06 | `make check` (e2e `tests/home-groups.spec.ts`) | e6b3000 | 2026-11-07 | pass |

`make check` on e6b3000: pytest 534 passed, ruff and `alembic check` clean, typecheck and build clean, unit
tests 136 OK, Playwright 243 passed.

## Seen failing first
The updated and new Home tests were run against the TT-066 UI before any frontend change: 10 of 14 failed.
The regions came in the old order, and there were no cards, no "· n" group headings, no Collapse all and
no zero-week line. The 4 that passed were the ones whose checks did not change (sidebar, strip tile,
My numbers drill-downs, Ideas and Claude).

## Visual check
The building agent looked at `home-cards`, `home-cards-dark`, `phone-home-cards` and `home-tasks-collapsed`.
After the first look, the phone's Collapse all / Expand all row is shorter, and the collapsed screenshot
waits for the chevrons to turn. Text stays `ink`/`ink-soft` on `surface`, so the theme contrast tests are
unaffected. The main session looks at them again before merging.

## Independent review
Self-review by the building agent over the whole diff; no separate reviewer agent was used.
- Drill-downs, `numbers=`, `attention=`, Show more and links: TT-065/TT-066's tests are unchanged apart from the heading names (RISK-TT-068-01).
- Two columns only from 1100px and a 40rem container; the phone page-frame test passes (RISK-TT-068-02).
- Folded headings keep their count; tiles open every group (RISK-TT-068-03).
- `groups.ts` guards every storage access, and a non-object or non-boolean value means the defaults (RISK-TT-068-04).

## Release review (G4)
Approved by the main session on the maintainer's behalf (delegation, 2026-11-07); see log.md.
