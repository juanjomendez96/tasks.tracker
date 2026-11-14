---
title: "Design: TT-042"
summary: "Status: approved at G3 (Class A: one approval with G2). No ADR, no SOUP."
type: "spec"
status: "done"
tags: ["spec", "tt-042"]
aliases: ["TT-042"]
related: []
updated: 2026-11-07
---

# Design: TT-042

_Status: approved at G3 (Class A: one approval with G2). No ADR, no SOUP._

## Approach
- **`scripts/pre_push.py`:**
  ```python
  # What `git rev-parse --local-env-vars` prints: git sets some of these for hooks (TT-042).
  GIT_LOCAL_VARS = ("GIT_ALTERNATE_OBJECT_DIRECTORIES", "GIT_CONFIG", "GIT_CONFIG_PARAMETERS", ...)

  def step_env(environ):
      """The environment for a step: everything except git's local variables."""
      return {k: v for k, v in environ.items() if k not in GIT_LOCAL_VARS}

  def runner(cmd, capture=False):
      done = subprocess.run(cmd, cwd=ROOT, capture_output=capture, text=True, env=step_env(os.environ))
  ```
- The hook's own `git(...)` keeps the environment: it runs in the checkout, where git's variables are
  right.
- **Tests** (`tests/test_pre_push.py`): `step_env` on a sample environment (TEST-TT-042-01);
  `runner` with `GIT_DIR` patched into `os.environ` pointing at another repository runs
  `git -C <tmp repo> rev-parse --absolute-git-dir` and gets the temporary repository (TEST-TT-042-02).
  The whole unit suite run through `runner` with `GIT_DIR` set, and the real push, are recorded in
  verification.md.

## Decisions
| Decision | Rationale | Rejected alternatives (one line each) | ADR |
|---|---|---|---|
| Fixed list (git's `local_repo_env`) | Pure and unit-testable; the list has been stable for years. | Ask `git rev-parse --local-env-vars` at run time: a git call in every run, not pure. Drop every `GIT_*`: also drops user settings such as `GIT_SSH_COMMAND`. | |
| Clean only the steps' environment | The hook's own git calls need the checkout's repository anyway. | Clear `os.environ` at start: also changes the hook's git calls, for no gain. | |

## Software items and interfaces
| Item | Change | Interface / contract | Requirements |
|---|---|---|---|
| `scripts/pre_push.py` | `GIT_LOCAL_VARS`, `step_env`, `runner(env=…)` | | REQ-TT-042-01, 02 |
| `tests/test_pre_push.py` | two tests | | REQ-TT-042-01, 02 |

## SOUP changes
None.
