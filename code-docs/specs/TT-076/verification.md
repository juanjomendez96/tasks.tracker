---
title: "Verification: TT-076"
summary: "Which test verified which requirement of TT-076, with commit, date and result."
type: "spec"
status: "done"
tags: ["spec", "tt-076"]
aliases: ["TT-076"]
related: []
updated: 2026-11-13
---

# Verification: TT-076

_One row per test run that counts as evidence. Result is `pass` or `fail`. Record the commit the run was made on._

Red first (2026-11-13): 6 of the 7 new tests in `tests/test_publish_evidence.py` failed (no `cleanup`, `sweep` or `FIRST_RUN_BRANCH`; exit 128 not an error; fetch failure left its worktree), the rest of the suite green.

Full unit suite (2026-11-13): `python3 -m unittest discover -s tests`, 145 OK. Ruff is not installed on the host; the script keeps the file's existing style. Not run: a real `make evidence` against GitHub (no PR before G4; a network failure was only simulated with a faked `subprocess.run`).

| Test | Requirement | Command | Commit | Date | Result |
|---|---|---|---|---|---|
| TEST-TT-076-01 | REQ-TT-076-01 | `python3 -m unittest discover -s tests` (145 OK) | WIP | 2026-11-13 | pass |
| TEST-TT-076-02 | REQ-TT-076-02 | `python3 -m unittest discover -s tests` (145 OK) | WIP | 2026-11-13 | pass |
| TEST-TT-076-03 | REQ-TT-076-03 | `python3 -m unittest discover -s tests` (145 OK) | WIP | 2026-11-13 | pass |
| TEST-TT-076-04 | REQ-TT-076-04 | `python3 -m unittest discover -s tests` (145 OK) | WIP | 2026-11-13 | pass |

## Independent review
Reviewer pass (sonnet/medium, read only). Findings and decisions:
- `cleanup` lacked a prune, so a failed `worktree remove` would pin the throwaway branch: fixed (prune before `branch -D`).
- `sweep` uses `-D` on an unchecked-out local `pr-evidence`: intended by REQ-TT-076-04 (the legacy branch is the bug's leftover, never pushed from).
- Fixed branch name collides for two concurrent first runs: accepted (rare; `sweep` skips live worktrees).
- Not covered: `main`'s `finally` and `sweep` call order, and a real-git integration test: accepted, `main` needs `gh`.

## Release review (G4)
- **Approved by (role):** <filled in by a human>
- **Signature / QMS record:** <reference to the signed record in the QMS; never filled in by Claude>
