---
title: "Requirements: TT-035"
summary: "Requirements of TT-035: CI has no browser tests and runs only for pull requests; Older runs are cancelled; Changed paths decide the jobs and 7 more."
type: "spec"
status: "done"
tags: ["spec", "tt-035"]
aliases: ["TT-035"]
related: []
updated: 2026-11-06
---

# Requirements: TT-035

_EARS wording. Status: G2 approved (relayed, 2026-11-06). Total: 10 requirements._

### REQ-TT-035-01: CI has no browser tests and runs only for pull requests
- **Statement:** The CI workflow shall have no Playwright job and no screenshot step, shall run on `pull_request` and `workflow_dispatch` only (not on push to `main`), and shall request no write permission.
- **Type:** functional (process)
- **Source:** ticket Part 1, items 1 and 2
- **Acceptance criteria:**
  - `ci.yml` has no `playwright`, `publish_evidence` or `push:` trigger, and its permissions are `contents: read`.

### REQ-TT-035-02: Older runs are cancelled
- **Statement:** WHEN a new CI run starts for the same ref, CI shall cancel the run still in progress.
- **Type:** functional
- **Source:** ticket Part 1, item 3
- **Acceptance criteria:**
  - `ci.yml` has `concurrency` with group `ci-${{ github.ref }}` and `cancel-in-progress: true`.

### REQ-TT-035-03: Changed paths decide the jobs
- **Statement:** The change classifier shall report `backend` when a changed path is under `backend/` or `.github/`, `frontend` when one is under `frontend/` or `.github/`, and `docs_only` when every changed path ends in `.md` or is under `docs/` or `specs/`; WHEN CI runs from `workflow_dispatch` or the diff cannot be computed, it shall report `backend` and `frontend`.
- **Type:** functional
- **Source:** ticket Part 1, item 4; scope.md D1
- **Acceptance criteria:**
  - `classify(["backend/app/x.py"])` → backend only; `["README.md", "specs/TT-035/scope.md"]` → docs-only; `[".github/workflows/ci.yml"]` → both; `[]` (unknown) → both.

### REQ-TT-035-04: Skipped jobs still pass and tiny jobs are merged
- **Statement:** The CI workflow shall run the PR-title check, the unit tests and the change classifier in one job, and the backend and frontend jobs shall depend on it and be skipped through a job-level `if:` on its outputs, never through workflow-level `paths`.
- **Type:** functional
- **Source:** ticket Part 1, items 4, 5 and 7; scope.md D2
- **Acceptance criteria:**
  - `ci.yml` has exactly three jobs; `backend` and `frontend` have `needs:` the quick job and an `if:` on its outputs; there is no `paths:` under `on:`; the PR-title regex is unchanged.

### REQ-TT-035-05: Faster backend job
- **Statement:** The backend job shall cache uv's downloads (`setup-uv` with `enable-cache: true`).
- **Type:** performance
- **Source:** ticket Part 1, item 6 (xdist out of scope, D3)
- **Acceptance criteria:**
  - `ci.yml` backend job's `setup-uv` step has `enable-cache: true`.

### REQ-TT-035-06: The pre-push hook decides what to run
- **Statement:** WHEN `git push` runs with the hook installed, the hook shall run nothing for deletions, tags and pushes to `main` or `pr-evidence`; shall refuse a pushed ref whose commit is not the checkout's `HEAD`; shall run only the unit tests when every changed file is docs-only; and shall otherwise run the stack check, ruff, typecheck and unit tests, followed by e2e unless `SKIP_E2E=1`.
- **Type:** functional
- **Source:** ticket Part 2, item 1; scope.md D6
- **Acceptance criteria:**
  - Unit tests of the decision function cover each case above, the new-branch case (diff from the merge base with `origin/main`) and an unknown base (treated as not docs-only), without Docker or a network.

### REQ-TT-035-07: The hook stops a failing push
- **Statement:** IF any step of the hook fails, THEN the hook shall stop at that step, exit non-zero so the push does not happen, name the step, and for e2e print where the Playwright output is.
- **Type:** functional
- **Source:** ticket Part 2, item 1
- **Acceptance criteria:**
  - With a fake runner where ruff fails, later steps do not run and the exit code is 1; with e2e failing, the output names `e2e/test-results`.

### REQ-TT-035-08: The hook uses this checkout's own stack
- **Statement:** WHEN the hook needs the stack, it shall use the compose project of the checkout it runs in: if that project's `api` and `web` are not running it shall run `make up` and wait up to 3 minutes for `/health` on that checkout's `API_PORT`, and IF the stack does not come up, THEN it shall stop with a message naming `WEB_PORT`, `API_PORT` and `DB_PORT`.
- **Type:** functional / data integrity
- **Source:** ticket Part 2, "Claude and worktrees"
- **Acceptance criteria:**
  - Unit test with a fake runner: not running → `make up` then health wait on the `.env` port; running → no `make up`.
  - Manual: a push from this worktree runs e2e against stack `tt-033-035` while the maintainer's stack runs.

### REQ-TT-035-09: One-command install and full local check
- **Statement:** `make install-git-hooks` shall set `core.hooksPath` to `.githooks`; `make up` shall print a reminder when it is not set; `make check` shall run backend tests, ruff check and format check, `alembic check`, typecheck and build, the unit tests and e2e, stopping at the first failure; `make e2e-changed` shall run only the Playwright tests affected by changes since `origin/main`.
- **Type:** functional
- **Source:** ticket Part 2, items 1 to 3
- **Acceptance criteria:**
  - `make -n check` lists those commands in that order; `make -n e2e-changed` contains `--only-changed=origin/main`; `make install-git-hooks` then `git config core.hooksPath` prints `.githooks` (manual).

### REQ-TT-035-10: The documented workflow matches
- **Statement:** CLAUDE.md, AGENTS.md, README and `docs/samd/sdlc.md` shall say that e2e runs locally through the pre-push hook and `make check`, that `make evidence` posts the screenshots from the laptop, how to bypass the hook, and how Claude pushes (D5); and shall no longer say that CI runs e2e or posts screenshots.
- **Type:** documentation
- **Source:** ticket, "Docs to update"
- **Acceptance criteria:**
  - A unit test finds no sentence claiming CI runs the Playwright tests in those four files, and finds `make install-git-hooks` and `make check` in README and AGENTS.md.
