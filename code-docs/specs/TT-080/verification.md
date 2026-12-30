---
title: "TT-080 Verification"
summary: "Record pre-merge verification and production release evidence separately."
type: "spec"
status: "draft"
tags: ["spec", "tt-080"]
aliases: []
related: ["[[specs/TT-080/scope]]"]
updated: 2026-12-30
---

# Verification

| Test | Requirements | Result | Date and commit |
|---|---|---|---|
| TEST-TT-080-01 | REQ-TT-080-01, REQ-TT-080-02, REQ-TT-080-03 | Pass | 2026-12-30, c4cfb60 |
| TEST-TT-080-02 | REQ-TT-080-05 | Pass | 2026-12-30, 4e36d83 |
| TEST-TT-080-03 | REQ-TT-080-07 | Pass | 2026-12-30, 4e36d83 |
| TEST-TT-080-04 | REQ-TT-080-06 | Pass | 2026-12-30, c4cfb60 |
| TEST-TT-080-05 | REQ-TT-080-04 | Pass | 2026-12-30, temporary v1.0.0 rehearsal from c4cfb60 |
| TEST-TT-080-06 | REQ-TT-080-01, REQ-TT-080-03, REQ-TT-080-04, REQ-TT-080-05, REQ-TT-080-07 | Pending post-merge deployment | |

Maintainer approval reference


Local browser evidence is saved as `site-pages-desktop.png` and `site-pages-phone.png`. The site suite passed all 100 tests. The guard accepted the matching default-branch version and rejected version mismatches, prerelease and pre-1.0 tags, and an off-branch commit. The temporary clone started at v0.0.54, generated v1.0.0 metadata with the existing scripts, preserved the changelog source commit in a merge, tagged the merge and built the static site. The real release preparation and live smoke check remain pending.

A clean temporary source copy also built with Node.js 24 LTS, the runtime configured for GitHub Actions.

## Full local checks

`SITE_PORT=4180 make check` passed 624 backend tests, Ruff, Alembic, frontend and test type checks, frontend build and 158 unit tests. Of 315 app browser cases, 314 passed. The existing phone roadmap test at `e2e/tests/phone/roadmap-range.spec.ts:25` measured the month label at 114.640625 px against a minimum of 140 px, matching TT-079 and TT-081. The full command exited at the app browser suite. The separate `make site-e2e` passed all 100 site tests. The TT-080 trace check passed all seven requirements. The project trace matrix still shows the 18 existing gaps recorded in TT-079.
