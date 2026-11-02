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

## Definition of done
- The tests that describe the change were written first and now pass, together with the rest of the
  suite (`make test`, `python3 -m unittest discover -s tests`, `make e2e`).
- Linters and typecheck are clean (ruff, `tsc`), and `alembic check` is clean for model changes.
- Docs that describe the behaviour (README, CLAUDE.md) are updated in the same change.
- UI changes have a Playwright test with a screenshot (`evidence(page, "name")`) for the PR.
- The change followed the development lifecycle in [docs/samd/sdlc.md](docs/samd/sdlc.md).
