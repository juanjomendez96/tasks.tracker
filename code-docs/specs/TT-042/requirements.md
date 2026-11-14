---
title: "Requirements: TT-042"
summary: "Requirements of TT-042: Steps get the environment without git's local variables; A step's git commands find their own repository."
type: "spec"
status: "done"
tags: ["spec", "tt-042"]
aliases: ["TT-042"]
related: []
updated: 2026-11-07
---

# Requirements: TT-042

_EARS wording. Status: approved at G2 (see log.md). Total: 2 requirements._

### REQ-TT-042-01: Steps get the environment without git's local variables
- **Statement:** WHEN the pre-push hook runs a step, the hook shall give it its own environment minus git's local variables (`GIT_DIR`, `GIT_WORK_TREE`, `GIT_INDEX_FILE`, `GIT_PREFIX`, `GIT_COMMON_DIR`, `GIT_OBJECT_DIRECTORY`, `GIT_ALTERNATE_OBJECT_DIRECTORIES` and the rest of `git rev-parse --local-env-vars`), and pass every other variable through unchanged.
- **Type:** functional (tooling)
- **Source:** ticket, Fix
- **Acceptance criteria:**
  - `step_env` removes each listed variable and keeps `PATH`, `SKIP_E2E`, `WEB_PORT`, `API_PORT`, `DB_PORT`.

### REQ-TT-042-02: A step's git commands find their own repository
- **Statement:** WHILE git has exported `GIT_DIR` to the hook, a step that runs `git -C <dir>` shall act on the repository in `<dir>`, so the unit step passes as it does outside the hook.
- **Type:** functional (tooling, regression)
- **Source:** ticket, Problem
- **Acceptance criteria:**
  - With `GIT_DIR` set to another repository, `runner` running `git -C <tmp repo> rev-parse --absolute-git-dir` prints the temporary repository's `.git`.
  - With `GIT_DIR` set, `runner` running `python3 -m unittest discover -s tests` exits 0; a real `git push` gets past `unit`.
