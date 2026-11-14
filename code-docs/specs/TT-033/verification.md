---
title: "Verification: TT-033"
summary: "Which test verified which requirement of TT-033, with commit, date and result."
type: "spec"
status: "done"
tags: ["spec", "tt-033"]
aliases: ["TT-033"]
related: []
updated: 2026-11-06
---

# Verification: TT-033

_One row per test run that counts as evidence. Result is `pass` or `fail`. Record the commit the run was made on._

Red first: `copy.spec.ts` failed 5 of 6 tests before the change (fallback: no "Copied", nothing on the
clipboard; failure: no message; task key: clipboard unchanged without the API; recovery codes: no
"Copied"; credentials: no Copy button). TEST-TT-033-01 (Clipboard API on localhost) passed before the
change: that path already worked in a secure context; it is kept as the regression check for it.
Evidence: `e2e/evidence/copy-credentials.png` (New user dialog, "Copied") and `e2e/evidence/copy-failed.png`
(token, "Press Ctrl+C" with the token selected), both looked at.

Full suite on c6f4553 (2026-11-06): `make check` on stack `tt-033-035` (pytest 430 passed; ruff; alembic check; typecheck and build; unittest 105 OK; Playwright 141 passed). The pre-push hook itself (`.githooks/pre-push`, fed the refs git would
send for this branch) also ran stack, lint, typecheck, unit and e2e on 1523ddd: exit 0, Playwright 140 passed.

| Test | Requirement | Command | Commit | Date | Result |
|---|---|---|---|---|---|
| TEST-TT-033-01 | REQ-TT-033-01 | `make e2e` inside `make check` (141 passed, ports 6173/9000) | c6f4553 | 2026-11-06 | pass |
| TEST-TT-033-02 | REQ-TT-033-02 | `make e2e` inside `make check` (141 passed, ports 6173/9000) | c6f4553 | 2026-11-06 | pass |
| TEST-TT-033-03 | REQ-TT-033-03 | `make e2e` inside `make check` (141 passed, ports 6173/9000) | c6f4553 | 2026-11-06 | pass |
| TEST-TT-033-04 | REQ-TT-033-04 | `make e2e` inside `make check` (141 passed, ports 6173/9000) (copy and sessions specs) | c6f4553 | 2026-11-06 | pass |
| TEST-TT-033-05 | REQ-TT-033-05 | `make e2e` inside `make check` (141 passed, ports 6173/9000) | c6f4553 | 2026-11-06 | pass |

## Independent review
Self-review by the building agent; no independent reviewer ran. Findings:
- The first recovery-code test read the list before it appeared (0 items). Resolved: wait for 10 items (test-only).
- In the failure state on the Tokens panel, "I have saved it" wraps under the field; acceptable for a rare state.
- Not tried from a real second device over the LAN; the test removes `navigator.clipboard`, which is the state a non-secure context gives.

## Release review (G4)
- **Approved by (role):** <filled in by a human>
- **Signature / QMS record:** <reference to the signed record in the QMS; never filled in by Claude>
