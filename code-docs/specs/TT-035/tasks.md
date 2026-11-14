---
title: "Tasks: TT-035"
summary: "The ordered build tasks of TT-035, each with its requirements and tests."
type: "spec"
status: "done"
tags: ["spec", "tt-035"]
aliases: ["TT-035"]
related: []
updated: 2026-11-06
---

# Tasks: TT-035

_Ordered; one red-green-refactor cycle each; one commit for the whole task (`fix(TT-035): ...`). Built
last, on stack `tt-033-035`. Status: G3 approved (relayed, 2026-11-06)._

| # | Task | Requirements | Tests | Status |
|---|---|---|---|---|
| 1 | unittest: `classify` cases (backend, frontend, `.github`, docs-only, unknown); seen failing (no module). Then `scripts/changes.py` with its CLI | REQ-TT-035-03 | TEST-TT-035-03 | done |
| 2 | unittest reading `ci.yml` as text: no Playwright/evidence/push trigger, read-only permissions, concurrency, three jobs, `needs`/`if:` on outputs, no `paths:`, `enable-cache: true`, title regex unchanged; seen failing. Then `ci.yml` | REQ-TT-035-01, 02, 04, 05 | TEST-TT-035-01, 02, 04, 05 | done |
| 3 | unittest: `plan` for deletions, tags, main, pr-evidence, not-`HEAD` refusal, docs-only, `SKIP_E2E`, new branch, unknown base; seen failing. Then `plan` and `parse` | REQ-TT-035-06 | TEST-TT-035-06 | done |
| 4 | unittest with a fake runner: stops at the first failing step with exit 1, e2e failure prints `e2e/test-results`; stack not running → `make up` + health wait on the `.env` port, running → none; seen failing. Then `run` and `.githooks/pre-push` | REQ-TT-035-07, 08 | TEST-TT-035-07, 08 | done |
| 5 | unittest: `make -n check`, `make -n e2e-changed`, `make -n install-git-hooks` output; seen failing. Then the Makefile targets and the `up` reminder | REQ-TT-035-09 | TEST-TT-035-09 | done |
| 6 | Manual: `make install-git-hooks`; a docs-only commit push dry run (`git push --dry-run` does not run hooks, so run the hook script with the stdin git would send) and a code push run against stack `tt-033-035` with e2e; record in verification.md. No real push before G4 | REQ-TT-035-06, 08 | TEST-TT-035-06, 08 (manual rows) | done |
| 7 | unittest: docs no longer claim CI runs e2e and name `make install-git-hooks` / `make check`; seen failing. Then CLAUDE.md, AGENTS.md, README, `docs/samd/sdlc.md`; ADR-0011 status per G3 | REQ-TT-035-10 | TEST-TT-035-10 | done |
| 8 | After G4, by the coordinator: PR run minutes from `gh run view --json jobs`, added to verification.md | (acceptance: at most about 5 billed minutes) | none | todo |

## Test plan
| Test | Where | Verifies |
|---|---|---|
| TEST-TT-035-01 | `tests/test_ci_workflow.py` | REQ-TT-035-01 |
| TEST-TT-035-02 | `tests/test_ci_workflow.py` | REQ-TT-035-02 |
| TEST-TT-035-03 | `tests/test_changes.py` | REQ-TT-035-03 |
| TEST-TT-035-04 | `tests/test_ci_workflow.py` | REQ-TT-035-04 |
| TEST-TT-035-05 | `tests/test_ci_workflow.py` | REQ-TT-035-05 |
| TEST-TT-035-06 | `tests/test_pre_push.py` (+ manual run) | REQ-TT-035-06 |
| TEST-TT-035-07 | `tests/test_pre_push.py` | REQ-TT-035-07 |
| TEST-TT-035-08 | `tests/test_pre_push.py` (+ manual run) | REQ-TT-035-08 |
| TEST-TT-035-09 | `tests/test_makefile_check.py` | REQ-TT-035-09 |
| TEST-TT-035-10 | `tests/test_docs_testing.py` | REQ-TT-035-10 |
