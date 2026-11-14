---
title: "Verification: TT-036"
summary: "Which test verified which requirement of TT-036, with commit, date and result."
type: "spec"
status: "done"
tags: ["spec", "tt-036"]
aliases: ["TT-036"]
related: []
updated: 2026-11-06
---

# Verification: TT-036

_One row per test run that counts as evidence. Result is `pass` or `fail`. Record the commit the run was made on._

Red first: with the tests changed and the services unchanged, `pytest` failed 24 tests for the stated
reasons (403 instead of 404, own row still served, `scope` still present, MCP messages "role here is");
the two Playwright tests failed (Analytics link still shown, 403). Then green after the change.
Evidence: `e2e/evidence/analytics-admins-only.png` (an editor opening Analytics), looked at.

Full suite on c6f4553 (2026-11-06): `make check` on stack `tt-033-035` (pytest 430 passed; ruff; alembic check; typecheck and build; unittest 105 OK; Playwright 141 passed). The pre-push hook itself (`.githooks/pre-push`, fed the refs git would
send for this branch) also ran stack, lint, typecheck, unit and e2e on 1523ddd: exit 0, Playwright 140 passed.

| Test | Requirement | Command | Commit | Date | Result |
|---|---|---|---|---|---|
| TEST-TT-036-01 | REQ-TT-036-01 | `make test` inside `make check` (430 passed) | c6f4553 | 2026-11-06 | pass |
| TEST-TT-036-02 | REQ-TT-036-02 | `make test` inside `make check` (430 passed) | c6f4553 | 2026-11-06 | pass |
| TEST-TT-036-03 | REQ-TT-036-03 | `make e2e` inside `make check` (141 passed, ports 6173/9000) | c6f4553 | 2026-11-06 | pass |
| TEST-TT-036-04 | REQ-TT-036-04 | `make test` inside `make check` (430 passed) | c6f4553 | 2026-11-06 | pass |
| TEST-TT-036-05 | REQ-TT-036-05 | `make test` inside `make check` (430 passed) + `analytics.spec.ts` in `make e2e` inside `make check` (141 passed, ports 6173/9000) | c6f4553 | 2026-11-06 | pass |

## Independent review
Self-review by the building agent; no independent reviewer ran. Findings:
- `reports.py` kept an unused `permissions` import after the change. Resolved (ruff).
- A non-admin changing project settings still gets 403 (asserted in `test_only_project_admins_see_analytics`), so the 404 rule stays inside Analytics.

## Release review (G4)
- **Approved by (role):** <filled in by a human>
- **Signature / QMS record:** <reference to the signed record in the QMS; never filled in by Claude>
