---
title: "Verification: TT-042"
summary: "Which test verified which requirement of TT-042, with commit, date and result."
type: "spec"
status: "done"
tags: ["spec", "tt-042"]
aliases: ["TT-042"]
related: []
updated: 2026-11-07
---

# Verification: TT-042

_One row per test run that counts as evidence. Result is `pass` or `fail`. Record the commit the run was made on._

Red first: both new tests in `tests/test_pre_push.py` failed before the fix: TEST-TT-042-01 because
`pre_push.step_env` did not exist, TEST-TT-042-02 because `git -C <mine> rev-parse --absolute-git-dir`
run by `runner` answered the other repository's `.git` (the inherited `GIT_DIR`). With the fix: 18/18.

The real failure: the whole unit suite (`COMMANDS["unit"]`) run through `pre_push.runner` with `GIT_DIR`
set to another repository (a scratch bare repository, standing in for the one git exports to hooks)
exits 0, 107 tests OK; before the fix the same setting gave 4 errors in `test_claude_session_hook.py`.
`python3 -m unittest discover -s tests` without it: 107 OK. The push of this branch, which runs the
hook with the fixed script, is recorded in log.md.

| Test | Requirement | Command | Commit | Date | Result |
|---|---|---|---|---|---|
| TEST-TT-042-01 | REQ-TT-042-01 | `python3 -m unittest discover -s tests` (107 OK) | see log.md (TT-042 fix commit) | 2026-11-07 | pass |
| TEST-TT-042-02 | REQ-TT-042-02 | `python3 -m unittest discover -s tests` (107 OK); unit suite through `runner` with `GIT_DIR` set (exit 0) | see log.md (TT-042 fix commit) | 2026-11-07 | pass |

## Independent review
Self-review by the building agent; no independent reviewer ran. Findings:
- The list is git's `local_repo_env` (`git rev-parse --local-env-vars`, git 2.x); `GIT_SSH_COMMAND` and
  other user settings pass through, as does everything the steps read (`PATH`, `SKIP_E2E`, ports).
- The hook's own `git(...)` calls keep the inherited environment on purpose: they run in the checkout,
  which is the repository `GIT_DIR` names.

## Release review (G4)
- **Approved by (role):** <filled in by a human>
- **Signature / QMS record:** <reference to the signed record in the QMS; never filled in by Claude>
