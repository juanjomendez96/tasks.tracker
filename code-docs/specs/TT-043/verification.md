---
title: "Verification: TT-043"
summary: "Which test verified which requirement of TT-043, with commit, date and result."
type: "spec"
status: "done"
tags: ["spec", "tt-043"]
aliases: ["TT-043"]
related: []
updated: 2026-11-07
---

# Verification: TT-043

_One row per test run that counts as evidence. Result is `pass` or `fail`. Record the commit the run was made on._

Red first (2026-11-07): `tests/test_pre_push_wrapper.py` failed with `python3: can't open file
'.../scripts/pre_push.py'` (exit 2), the ticket's error; `tests/test_publish_evidence.py` failed with no
`fresh` and `playwright test` in `make -n evidence`. The unit tests ran without `GIT_DIR` (TT-042).

Full suite on 7c26a13 (2026-11-07): `make check` on stack `tt-039` (pytest 432 passed; ruff; alembic
check; typecheck and build; unittest 116 OK; Playwright 145 passed).

Not run: a real `make evidence` push, because the branch has no PR yet (no push before G4). After the
PR exists, `make evidence` from this worktree is the end-to-end check of both requirements.

| Test | Requirement | Command | Commit | Date | Result |
|---|---|---|---|---|---|
| TEST-TT-043-01 | REQ-TT-043-01 | `python3 -m unittest discover -s tests` (116 OK; also inside `make check`) | 7c26a13 | 2026-11-07 | pass |
| TEST-TT-043-02 | REQ-TT-043-02 | `python3 -m unittest discover -s tests` (116 OK; also inside `make check`) | 7c26a13 | 2026-11-07 | pass |

## Independent review
Self-review by the building agent; no independent reviewer ran. Findings:
- `fresh` compares file times with the commit time: screenshots taken before an amend or a later commit
  are refused; the message says to run `make e2e evidence`. Accepted (safe side).
- The wrapper skips any checkout without the script, not only `pr-evidence` (RISK-TT-043-01). Accepted.

## Release review (G4)
- **Approved by (role):** <filled in by a human>
- **Signature / QMS record:** <reference to the signed record in the QMS; never filled in by Claude>
