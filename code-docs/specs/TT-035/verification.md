---
title: "Verification: TT-035"
summary: "Which test verified which requirement of TT-035, with commit, date and result."
type: "spec"
status: "done"
tags: ["spec", "tt-035"]
aliases: ["TT-035"]
related: []
updated: 2026-11-06
---

# Verification: TT-035

_One row per test run that counts as evidence. Result is `pass` or `fail`. Record the commit the run was made on._

Red first: the five new unittest modules failed for the stated reasons (no `changes`/`pre_push` modules,
no Makefile targets, `ci.yml` with Playwright, push trigger, no concurrency, no cache, docs still saying
CI runs e2e). Manual hook runs (fed the stdin git sends): a branch that is not HEAD was refused (exit 1);
a push to `main` ran nothing (exit 0); the full code push ran all steps against `tt-033-035` (exit 0).
`make install-git-hooks` was not run in this worktree: `core.hooksPath` is shared by every checkout of the
repository, and the main checkout (on `main`) has no `.githooks` yet, so setting it now would switch off its
hooks. The billed minutes of the PR run are measured after the PR is opened (task 8).

Full suite on c6f4553 (2026-11-06): `make check` on stack `tt-033-035` (pytest 430 passed; ruff; alembic check; typecheck and build; unittest 105 OK; Playwright 141 passed). The pre-push hook itself (`.githooks/pre-push`, fed the refs git would
send for this branch) also ran stack, lint, typecheck, unit and e2e on 1523ddd: exit 0, Playwright 140 passed.

| Test | Requirement | Command | Commit | Date | Result |
|---|---|---|---|---|---|
| TEST-TT-035-01 | REQ-TT-035-01 | `python3 -m unittest discover -s tests` (105 OK; also inside `make check`) | c6f4553 | 2026-11-06 | pass |
| TEST-TT-035-02 | REQ-TT-035-02 | `python3 -m unittest discover -s tests` (105 OK; also inside `make check`) | c6f4553 | 2026-11-06 | pass |
| TEST-TT-035-03 | REQ-TT-035-03 | `python3 -m unittest discover -s tests` (105 OK; also inside `make check`) | c6f4553 | 2026-11-06 | pass |
| TEST-TT-035-04 | REQ-TT-035-04 | `python3 -m unittest discover -s tests` (105 OK; also inside `make check`) | c6f4553 | 2026-11-06 | pass |
| TEST-TT-035-05 | REQ-TT-035-05 | `python3 -m unittest discover -s tests` (105 OK; also inside `make check`) | c6f4553 | 2026-11-06 | pass |
| TEST-TT-035-06 | REQ-TT-035-06 | `python3 -m unittest discover -s tests` (105 OK; also inside `make check`) + manual hook runs | c6f4553 | 2026-11-06 | pass |
| TEST-TT-035-07 | REQ-TT-035-07 | `python3 -m unittest discover -s tests` (105 OK; also inside `make check`) | c6f4553 | 2026-11-06 | pass |
| TEST-TT-035-08 | REQ-TT-035-08 | `python3 -m unittest discover -s tests` (105 OK; also inside `make check`) + the full hook run on `tt-033-035` | c6f4553 | 2026-11-06 | pass |
| TEST-TT-035-09 | REQ-TT-035-09 | `python3 -m unittest discover -s tests` (105 OK; also inside `make check`) + `make check` itself | c6f4553 | 2026-11-06 | pass |
| TEST-TT-035-10 | REQ-TT-035-10 | `python3 -m unittest discover -s tests` (105 OK; also inside `make check`) | c6f4553 | 2026-11-06 | pass |

## Independent review
Self-review by the building agent; no independent reviewer ran. Findings:
- `setup-uv` `enable-cache` needs a dependency file and there is no `uv.lock`. Resolved: `cache-dependency-glob: backend/pyproject.toml`.
- `make check` first called `$(MAKE) test` without `-f`, which fails when the Makefile is named with `-f`. Resolved: `$(MAKE) -f $(firstword $(MAKEFILE_LIST))`.
- The `if:` with `!cancelled()` on backend/frontend and the PR-title failure path can only be seen on GitHub; check them on this PR's run.

## Release review (G4)
- **Approved by (role):** <filled in by a human>
- **Signature / QMS record:** <reference to the signed record in the QMS; never filled in by Claude>
