---
title: "Scope: TT-042 The pre-push hook runs its steps without git's local variables"
summary: "Change type: bug fix (ships in TT-038's PR, released as fix:). Ticket: TT-042. Status: approved at G1 (see log.md)."
type: "spec"
status: "done"
tags: ["spec", "tt-042"]
aliases: ["TT-042"]
related: []
updated: 2026-11-07
---

# Scope: TT-042 The pre-push hook runs its steps without git's local variables

_Change type: bug fix (ships in TT-038's PR, released as `fix:`). Ticket: TT-042. Status: approved at G1 (see log.md)._

## Goal
A normal `git push` from any checkout gets past the hook's unit step: the steps the hook runs never
inherit the git variables that git sets for the hook itself.

## Problem report
- **Observed (2026-11-07, pushing TT-038 from a worktree):** the hook (TT-035) stops at `unit`;
  `tests/test_claude_session_hook.py` fails 4 tests (`git_branch` is None, `git branch old-branch` exits 128).
  The same suite passes 105/105 when run by hand or in `make check`.
- **Cause:** git exports `GIT_DIR` (and related variables) to hooks. `scripts/pre_push.py`'s `runner` passes
  the whole environment to its steps; those tests build temporary repositories with `git -C <tmp>`, and an
  inherited `GIT_DIR` overrides `-C`. Reproduced with a dummy `GIT_DIR`: 4 errors; without it: OK.
- **Expected:** the steps see the environment minus git's local variables; everything else (PATH,
  `SKIP_E2E`, ports) passes through.
- **How to reproduce:** `GIT_DIR=<any repo> python3 -m unittest tests.test_claude_session_hook`.

## In scope
- `scripts/pre_push.py`: a pure `step_env(environ)` (fixed list of git's local variables, as printed by
  `git rev-parse --local-env-vars`), used by `runner`.
- Tests in `tests/test_pre_push.py`; a few words in CLAUDE.md.

## Out of scope
- Changing the session-hook tests (they are right to use `git -C`).
- The hook's own `git(...)` calls (cwd is the checkout; git's variables there point at the same repository).
- Any other hook behaviour (plan, ports, stack).

## Affected software items
| Item | Safety class | How it is affected |
|---|---|---|
| Tooling (`scripts/pre_push.py`) | A | Steps run with git's local variables removed. |
| Application (backend, frontend, database) | A | None. |

## Regulatory impact screen
| Question | Answer | Notes |
|---|---|---|
| Can this change affect patient safety or a clinical output? (ISO 14971) | no | Not a medical device. |
| Does it change how personal or health data is collected, stored, shared or deleted? (GDPR) | no | |
| Does it touch authentication, authorization, secrets, network exposure or logging? (ISO 27001) | no | |
| Does it create, change or delete a GxP record or its audit trail? (ALCOA+) | no | |
| Does it add or update third-party software (SOUP)? (IEC 62304) | no | |
| Does it change user-facing behavior, labeling or instructions for use? | no | Developer tooling only. |

## Safety impact
None.
