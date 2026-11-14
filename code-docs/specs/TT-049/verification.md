---
title: "Verification: TT-049"
summary: "Which test verified which requirement of TT-049, with commit, date and result."
type: "spec"
status: "done"
tags: ["spec", "tt-049"]
aliases: ["TT-049"]
related: []
updated: 2026-11-07
---

# Verification: TT-049

_One row per test run that counts as evidence. Result is `pass` or `fail`. Record the commit the run was made on._

Red first (2026-11-07): `make -n typecheck` had no e2e step (test failed); `make typecheck` then failed with TS2345 at `analytics-export.spec.ts:98`; the hook's run test failed until the step ran `make typecheck`.

Full suite on e39796d (2026-11-07): `make check` on stack `tt-049` (pytest 473 passed; ruff; alembic check; typecheck of frontend and e2e; build; unittest 130 OK; Playwright 164 passed).

| Test | Requirement | Command | Commit | Date | Result |
|---|---|---|---|---|---|
| TEST-TT-049-01 | REQ-TT-049-01 | `python3 -m unittest discover -s tests` (130 OK; also inside `make check`); `make typecheck` exit 0 | e39796d | 2026-11-07 | pass |
| TEST-TT-049-02 | REQ-TT-049-02 | `python3 -m unittest discover -s tests` (130 OK; also inside `make check`) | e39796d | 2026-11-07 | pass |

## Independent review
Self-review by the building agent; no independent reviewer ran. Findings:
- `make typecheck` now needs `make e2e-install` on the host (RISK-TT-049-02). Accepted.
- CI's frontend job still does not typecheck `e2e/` (out of scope, the ticket says local only).

## Release review (G4)
- **Approved by (role):** <filled in by a human>
- **Signature / QMS record:** <reference to the signed record in the QMS; never filled in by Claude>
