---
title: "Scope: TT-035 Cut CI minutes: browser tests run locally before every push"
summary: "Change type: improvement (released as fix:, patch). Ticket: TT-035. Status: G1 approved (relayed, 2026-11-06). Shares one branch (fix/tt-033-036-copy-ports-ci-analytics) and one PR with TT-033, TT-034 and TT-036, at the."
type: "spec"
status: "done"
tags: ["spec", "tt-035"]
aliases: ["TT-035"]
related: []
updated: 2026-11-06
---

# Scope: TT-035 Cut CI minutes: browser tests run locally before every push

_Change type: improvement (released as `fix:`, patch). Ticket: TT-035. Status: G1 approved (relayed, 2026-11-06)._
_Shares one branch (`fix/tt-033-036-copy-ports-ci-analytics`) and one PR with TT-033, TT-034 and TT-036, at the
maintainer's request, to save GitHub Actions minutes. Built last: the hook runs the suite the other three
change, and needs TT-034's ports to run in a worktree._

## Goal
CI becomes a few-minute safety net (PR title, unit tests, backend, frontend) that runs once per PR push,
only for what changed; the Playwright suite runs on the developer's machine, automatically, before every
push. Measured today: about 17 billed minutes per run, e2e 11 of them, plus a full rerun on every merge.

## Decisions (proposals, to confirm at G1)
| # | Question | Options | Proposal |
|---|---|---|---|
| D1 | How jobs are skipped by path | (a) one small in-repo script (`scripts/changes.py`, stdlib, unit-tested) run as a step of the merged quick job, which sets job outputs; backend and frontend jobs `needs:` it and use `if:`; (b) `dorny/paths-filter` pinned to a commit; (c) workflow-level `on.pull_request.paths` | **(a)**: no new third-party action (SOUP) with access to the token, the same rules are reused by the pre-push hook for "docs-only", and they are tested. (c) leaves required checks pending forever. |
| D2 | Release-tooling unit tests only when `scripts/**` or `tests/**` change (ticket) | (a) always run them inside the merged quick job; (b) only on those paths | **(a)**: they take seconds inside a job that is billed a full minute anyway, and `tests/` also checks docs (`test_docs_*`), which docs-only PRs change. |
| D3 | `pytest-xdist -n auto` | (a) out of scope, follow-up idea; (b) per-worker databases now | **(a)**: `backend/tests/conftest.py` uses one fixed `tracker_test` database, drops its schema at session start and truncates every table after each test, so parallel workers would wipe each other. It needs a per-worker database name (`PYTEST_XDIST_WORKER`) and a new dev dependency; the gain on a 2-vCPU private runner is about a minute. |
| D4 | Faster local e2e: `workers` / `fullyParallel` | (a) out of scope, follow-up idea; (b) now | **(a)**: `playwright.config.ts` says `fullyParallel: false // tests share one database`, `workers: 1`, and several specs touch global state (users, tokens, sessions, audit). Making them parallel-safe is its own task. `make e2e-changed` is in scope. |
| D5 | A Claude session that runs `git push` (the e2e suite takes several minutes; the Bash tool's foreground limit is 10 minutes) | (a) document: run `git push` with `run_in_background`, and push from the worktree that has the branch checked out; (b) the hook skips e2e when `make check` already passed on the same commit (a stamp file in the git dir) | **(a)** (KISS). (b) saves a second run after `make check`, but adds state that can lie; note it as an idea. |
| D6 | Pushing a branch that is not the checked-out `HEAD` (e.g. pushing the worktree's branch from the main checkout) | (a) the hook refuses (it would test the wrong tree against the wrong stack) and says to push from the worktree, or `--no-verify`; (b) test it anyway | **(a)**. |
| D7 | ADR | (a) ADR-0011 "Run browser tests locally before push, not in CI" (Proposed); (b) no ADR | **(a)**: it changes where verification is enforced (definition of done), which is hard to see later from the code alone. |

## Measured facts
- The repository is private on a free plan: branch protection and required status checks are not
  available (`gh api .../branches/main/protection` answers 403 "Upgrade to GitHub Pro"). Skipped jobs
  therefore block nothing today; the design still uses job-level `if:` so a skipped job reports
  "skipped" (which counts as passing) if required checks are turned on later.
- Host Python is 3.9: the hook script and `scripts/changes.py` must run on it (stdlib only).

## In scope
**Part 1, `ci.yml`:**
- No `e2e` job (and no screenshot comment step, no `contents: write` / `pull-requests: write`).
- `on: pull_request` and `workflow_dispatch`; no `push` to `main`.
- `concurrency: { group: ci-${{ github.ref }}, cancel-in-progress: true }`.
- One quick job "Checks (PR title, unit tests, changed paths)": PR title (pull requests only),
  `python -m unittest discover -s tests`, and `scripts/changes.py` outputs `backend` and `frontend`.
- `backend` runs when `backend/**` or `.github/**` changed (or on `workflow_dispatch`); `frontend` when
  `frontend/**` or `.github/**` changed. Docs-only PRs (`*.md`, `docs/**`, `specs/**`) run the quick job only.
- `setup-uv` with `enable-cache: true`.

**Part 2, local:**
- `.githooks/pre-push` (shell, two lines) calling `scripts/pre_push.py` (stdlib, Python 3.9).
- Decisions: nothing for deletions, tags, and pushes to `main` or `pr-evidence`; refuse a ref that is not
  `HEAD` (D6); docs-only pushes run the unit tests only; otherwise start this checkout's stack if it is not
  running (`make up`, wait for `/health` on its `API_PORT`), then ruff (check and format), typecheck and
  unit tests, then `make e2e` unless `SKIP_E2E=1`. Stops the push on the first failure and says where the
  Playwright output is (`e2e/test-results`). `git push --no-verify` bypasses it.
- `make install-git-hooks` (`git config core.hooksPath .githooks`, shared by every worktree); `make up`
  prints a reminder when it is not set.
- `make check`: backend `make test`, ruff check and format check, `alembic check`, typecheck and build,
  unit tests, `make e2e`.
- `make e2e-changed`: `playwright test --only-changed=origin/main` (Playwright 1.64.1 has it).
- Docs: CLAUDE.md (Browser tests and evidence, Commands), AGENTS.md (definition of done, how Claude
  pushes), README (testing, hook install, CI table), `docs/samd/sdlc.md` (steps 8, 11, 12, diagram).

## Out of scope
- `pytest-xdist` (D3), parallel Playwright (D4), a "passed on this commit" stamp (D5 (b)): follow-up ideas.
- An optional manual `workflow_dispatch` e2e job (ticket: "optional, later").
- A GitHub PR template file (the repository has none; the `pr-description` skill's checklist already
  asks for tests; adding "e2e passed locally (`make check`)" there is outside this repository).
- Changing `release.yml`, `scripts/publish_evidence.py` or the `pr-evidence` branch.
- Measuring the minutes of the PR run itself happens after the PR is opened (post-G4, by the
  coordinator, `gh run view --json jobs`), and is added to verification.md then.

## Affected software items
| Item | Safety class | How it is affected |
|---|---|---|
| Build and CI (`.github/workflows/ci.yml`) | A | Jobs, triggers, filters. |
| Developer tooling (`.githooks/pre-push`, `scripts/pre_push.py`, `scripts/changes.py`, `Makefile`) | A | New. |
| Backend, frontend, database | A | None. |

## Regulatory impact screen
| Question | Answer | Notes |
|---|---|---|
| Can this change affect patient safety or a clinical output? (ISO 14971) | no | Not a medical device. |
| Does it change how personal or health data is collected, stored, shared or deleted? (GDPR) | no | |
| Does it touch authentication, authorization, secrets, network exposure or logging? (ISO 27001) | yes | CI loses the job that had `contents: write`; no new action gets the token (D1). |
| Does it create, change or delete a GxP record or its audit trail? (ALCOA+) | no | |
| Does it add or update third-party software (SOUP)? (IEC 62304) | no | (with D1 (a)) |
| Does it change user-facing behavior, labeling or instructions for use? | yes | Developer workflow: docs updated. Verification moves from CI to the developer's machine (ADR-0011). |

## Safety impact
None.
