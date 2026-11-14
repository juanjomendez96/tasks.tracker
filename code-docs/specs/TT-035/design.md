---
title: "Design: TT-035"
summary: "Status: G2+G3 approved (relayed, 2026-11-06). D1 to D7 approved as proposed. ADR-0011 (Accepted) records moving e2e from CI to the pre-push hook."
type: "spec"
status: "done"
tags: ["spec", "tt-035"]
aliases: ["TT-035"]
related: []
updated: 2026-11-06
---

# Design: TT-035

_Status: G2+G3 approved (relayed, 2026-11-06). D1 to D7 approved as proposed. ADR-0011
(Accepted) records moving e2e from CI to the pre-push hook._

## Approach

### `scripts/changes.py` (stdlib, Python 3.9)
- `classify(paths: list[str]) -> dict` with `backend`, `frontend`, `docs_only` (REQ-TT-035-03). An empty
  or unknown list means "everything changed".
- `is_docs(path)`: ends with `.md`, or starts with `docs/` or `specs/`.
- CLI for CI: `python3 scripts/changes.py <base-sha> <head-sha>` runs `git diff --name-only base...head`,
  prints `backend=true|false` and `frontend=true|false` for `$GITHUB_OUTPUT`; any git error → both true.

### `ci.yml`
```yaml
on: { pull_request: {}, workflow_dispatch: {} }
permissions: { contents: read }
concurrency: { group: ci-${{ github.ref }}, cancel-in-progress: true }
jobs:
  checks:            # "Checks (PR title, unit tests, changed paths)"
    outputs: { backend: ..., frontend: ... }
    steps: checkout (fetch-depth: 0) → setup-python 3.12 → changes (id: changes; first, so outputs exist
           even if a later step fails) → PR title (if pull_request) → unittest
  backend:  needs: checks, if: ${{ !cancelled() && needs.checks.outputs.backend == 'true' }}
            (as today, setup-uv with enable-cache: true)
  frontend: needs: checks, if: ${{ !cancelled() && needs.checks.outputs.frontend == 'true' }}
```
- On `workflow_dispatch` the changes step writes both true without a diff.
- `!cancelled()` lets backend and frontend still run when only the title check failed (their result is
  still useful); a skipped job reports "skipped", which GitHub counts as passing for required checks.
- Billing estimate: checks 1 + backend 3 (2 with a warm uv cache) + frontend 1 = 4 to 5 minutes; docs-only
  1; merges 0.

### Pre-push hook
- `.githooks/pre-push` (executable):
  ```sh
  #!/bin/sh
  exec python3 "$(git rev-parse --show-toplevel)/scripts/pre_push.py" "$@"
  ```
  `core.hooksPath=.githooks` is relative, so each worktree runs the hook of its own branch.
- `scripts/pre_push.py`:
  - `parse(stdin) -> list[Update]` (`local_ref local_sha remote_ref remote_sha` lines).
  - `plan(updates, head, changed, env) -> list[str] | Refuse`, pure (REQ-TT-035-06): drop deletions
    (local sha all zeros), non-`refs/heads/` remote refs, and `refs/heads/main` / `refs/heads/pr-evidence`;
    nothing left → `[]`. Any remaining `local_sha != head` → `Refuse("push from the checkout that has
    <branch> checked out, or use --no-verify")`. `changed(update)` gives the paths (`remote_sha..local_sha`,
    or `merge-base origin/main local_sha..local_sha` for a new branch, `None` when unknown). All docs →
    `["unit"]`; else `["stack", "lint", "typecheck", "unit"] + ([] if env.get("SKIP_E2E") == "1" else ["e2e"])`.
  - `run(steps, runner, ports) -> int` (REQ-TT-035-07, 08) with an injectable `runner` (tests pass a fake):
    - `stack`: `docker compose ps --status running --services` contains `api` and `web`, else `make up`,
      then poll `http://localhost:<API_PORT>/health` every 2 s for up to 180 s (`urllib`).
    - `lint`: `docker compose exec -T api ruff check app tests alembic` and `ruff format --check ...`.
    - `typecheck`: `docker compose exec -T web npm run typecheck`.
    - `unit`: `python3 -m unittest discover -s tests` on the host.
    - `e2e`: `make e2e`; on failure prints "Playwright output: e2e/test-results (traces: npx playwright show-trace ...)".
    - Prints each step's name before running it; stops at the first failure; exit code 1.
  - Ports come from the environment, else `.env`, else the defaults (same rule as the Makefile, TT-034);
    only the port keys are read from `.env`.
- Running the containers' tools (`exec`) instead of host tools means a fresh worktree needs no
  `uv`/`node_modules` on the host for lint and typecheck; e2e still needs `make e2e-install` once.

### Makefile
- `install-git-hooks`: `git config core.hooksPath .githooks`.
- `up`: after `init_env.py`, `@git config core.hooksPath >/dev/null || echo "Tip: make install-git-hooks ..."`.
- `lint`, `typecheck`, `unit` as small targets (the hook and `check` share their commands).
- `check: test lint alembic-check typecheck build unit e2e` run in that order (`$(MAKE)` calls in one
  recipe so the order is fixed and it stops at the first failure).
- `e2e-changed`: as `e2e` with `--only-changed=origin/main`.

### Claude
- AGENTS.md / CLAUDE.md: Claude runs `git push` from the task's worktree with `run_in_background` (the
  hook can take longer than the 10-minute foreground limit), and never with `--no-verify` unless the
  maintainer says so.

## Decisions
| Decision | Rationale | Rejected alternatives (one line each) | ADR |
|---|---|---|---|
| e2e locally in a pre-push hook | 65% of CI minutes; the stack is on the laptop anyway. | Keep e2e in CI on a label: still minutes, and forgotten labels. | ADR-0011 |
| In-repo `changes.py` (D1) | No new action with the token; reused by the hook; tested. | `dorny/paths-filter`: SOUP for 20 lines. Workflow-level `paths`: required checks hang. | ADR-0011 |
| One quick job with outputs | Pays the per-job minute rounding once. | Separate `changes`, `pr-title`, `unit` jobs: three billed minutes. | |
| Hook logic in Python, shell only `exec`s it | Testable with stdlib `unittest`; Python 3.9 on the host. | All in shell: no unit test of the decisions. | |
| Lint and typecheck inside the containers | Same versions as the image; nothing to install per worktree. | Host `uv`/`npm`: missing in fresh worktrees. | |
| Refuse a ref that is not `HEAD` (D6) | Otherwise the hook tests another tree. | Check out the ref in a temp worktree: slow and needs another stack. | |
| Unit tests always in the quick job (D2) | Free inside the billed minute; guard docs. | Path-filter them: saves nothing. | |

## Software items and interfaces
| Item | Change | Interface / contract | Requirements |
|---|---|---|---|
| `.github/workflows/ci.yml` | rewritten as above | GitHub check names: "Checks (...)", "Backend (...)", "Frontend (...)" | REQ-TT-035-01 to 05 |
| `scripts/changes.py` | new | `classify(paths)`; CLI `base head` → `$GITHUB_OUTPUT` lines | REQ-TT-035-03 |
| `.githooks/pre-push`, `scripts/pre_push.py` | new | git pre-push stdin; env `SKIP_E2E` | REQ-TT-035-06 to 08 |
| `Makefile` | `install-git-hooks`, `check`, `e2e-changed`, `lint`, `typecheck`, `unit`, `up` reminder | | REQ-TT-035-09 |
| README, CLAUDE.md, AGENTS.md, `docs/samd/sdlc.md` | workflow text | | REQ-TT-035-10 |
| `tests/test_changes.py`, `tests/test_pre_push.py`, `tests/test_ci_workflow.py`, `tests/test_makefile_check.py`, `tests/test_docs_testing.py` | new stdlib tests | | REQ-TT-035-01 to 10 |

## SOUP changes
None.
