---
title: "Verification: TT-051"
summary: "Which test verified which requirement of TT-051, with commit, date and result."
type: "spec"
status: "done"
tags: ["spec", "tt-051"]
aliases: ["TT-051"]
related: []
updated: 2026-11-07
---

# Verification: TT-051

_One row per test run that counts as evidence. Result is `pass` or `fail`. Record the commit the run was made on._

Red first (2026-11-07): 6 tests in `tests/test_publish_evidence.py` failed with AttributeError (no `screenshots`, `evidence_names`, `changed_specs`).

Full suite on e39796d (2026-11-07): `make check` on stack `tt-049` (pytest 473 passed; ruff; alembic check; typecheck of frontend and e2e; build; unittest 130 OK; Playwright 164 passed).

| Test | Requirement | Command | Commit | Date | Result |
|---|---|---|---|---|---|
| TEST-TT-051-01 | REQ-TT-051-01 | `python3 -m unittest discover -s tests` (130 OK; also inside `make check`) | e39796d | 2026-11-07 | pass |
| TEST-TT-051-02 | REQ-TT-051-02 | `python3 -m unittest discover -s tests` (130 OK; also inside `make check`) | e39796d | 2026-11-07 | pass |

## Independent review
Self-review by the building agent; no independent reviewer ran. Findings:
- Dry run on this branch after `make check` (functions called directly, no push): the one changed spec `e2e/tests/analytics-export.spec.ts` gives `analytics-export-menu.png` and `analytics-print.png`, out of 126 fresh PNGs (the TT-043 rule alone would post 126).
- Not run: a real `make evidence` post (no PR before G4).
- TT-043's accepted spec names `fresh`; it is now `screenshots(since=...)`, and TEST-TT-043-02 is kept.

## Release review (G4)
- **Approved by (role):** <filled in by a human>
- **Signature / QMS record:** <reference to the signed record in the QMS; never filled in by Claude>
