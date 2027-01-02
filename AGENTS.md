# Working agreements

Rules for every agent and every person changing this repository. Project facts (stack, data model,
commands, conventions) live in [CLAUDE.md](CLAUDE.md), which also pulls this file in.

## How we build: TDD, KISS, YAGNI

1. **TDD: the test comes first.** Write a failing test that describes the behaviour, watch it fail for
   the right reason, write the least code that makes it pass, then refactor with the tests green. Bug
   fixes start with a test that reproduces the bug. Backend tests run against a real Postgres
   (`make test`); UI behaviour gets a Playwright test (`make e2e`).
2. **KISS: the simplest thing that works.** Prefer plain code over abstractions, one obvious way over
   configurable ones, and the existing pattern in the codebase over a new one. Logic lives in
   `backend/app/services`; routers and MCP tools stay thin.
3. **YAGNI: build only what is asked now.** No options, columns, endpoints, tools or screens "for
   later". If a need is not in the task, leave it out and note it as an idea instead. Delete code that
   nothing uses.

When these pull against each other, YAGNI decides *what* to build, TDD decides *how* to start, and
KISS decides *the shape* of the solution.

## One task, one worktree, one Claude session
Every task from the board is built in its own git worktree by its own Claude session, never inside
another task's session:
- In Claude Code, the session that picks up the task hands it to a background agent started with
  `isolation: "worktree"` (one agent per task). The session hooks record each agent as its own session
  under the one that started it, with its worktree and branch (TT-027), so the Sessions page shows one
  session per task.
- The agent works on the task's branch (`fix/tt-NNN-...`), runs its own compose project on its own ports,
  and never uses the main checkout's stack. Before its first `make up` in the worktree:
  `COMPOSE_PROJECT_NAME=tt-NNN WEB_PORT=6173 API_PORT=9000 DB_PORT=6432 WEB_PROD_PORT=9080 make up`
  (any free ports). They are written into the worktree's `.env`, so later `make e2e`, `make test` and
  `docker compose` calls there use that stack; set `TRACKER_ADMIN_TOTP_SECRET` in that `.env` for e2e.
- Agents cannot ask the maintainer: the session that started them relays the gates (G1, G2+G3, G4) and
  the decisions, and opens and merges the PR only after G4.
- Pushing runs the pre-push hook (`make install-git-hooks`, TT-035): the checks and the whole browser suite
  against the worktree's own stack, which takes several minutes. Claude runs `git push` from the task's
  worktree with `run_in_background` (the foreground limit is 10 minutes), never from another checkout
  (the hook refuses) and never with `--no-verify` or `SKIP_E2E=1` unless the maintainer says so.

## Definition of done
- Before removing a finished task's worktree, verify its isolated Compose project name and run
  `docker compose -p tt-NNN down --volumes --remove-orphans` there (use the actual task project name).
  Remove its unused task-built images by tag and check for leftover containers, images and volumes,
  including any temporary retry stacks. Check `docker system df` for unused build cache and report
  any cleanup left outstanding. Preserve the main stack, shared images and other projects' data.
- The tests that describe the change were written first and now pass, together with the rest of the
  suite: `make check` (backend tests, ruff, `alembic check`, typecheck and build, unit tests, `make e2e`).
  All checks run locally. The pre-push hook runs the browser suite and `make check` is the proof at G4.
- Linters and typecheck are clean (ruff, `tsc`), and `alembic check` is clean for model changes.
- Docs that describe the behaviour (CLAUDE.md, the feature guide and module pages in `code-docs/`, the README when a headline feature changes) are updated in the same change; the drift tests in `tests/test_code_docs.py` enforce the shape.
- UI changes have a Playwright test with a screenshot (`evidence(page, "name")`), posted to the PR with
  `make evidence` from the laptop.
- The change followed the development lifecycle in [code-docs/samd/sdlc.md](code-docs/samd/sdlc.md).
