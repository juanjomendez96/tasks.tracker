---
title: "ADR-0011: Run browser tests locally before push, not in CI"
summary: "We will run the Playwright suite on the developer's machine, before every push, through a versioned pre-push hook (.githooks/pre-push → scripts/prepush.py, installed with make install-git-hooks), against the checkout's own."
type: "adr"
status: "Accepted"
tags: ["adr", "decision"]
aliases: ["ADR-0011", "TT-035"]
related: []
updated: 2026-11-06
---

# ADR-0011: Run browser tests locally before push, not in CI

- **Status:** Accepted
- **Date:** 2026-11-06
- **Change:** TT-035
- **Requirements:** REQ-TT-035-01, REQ-TT-035-03, REQ-TT-035-04, REQ-TT-035-06, REQ-TT-035-08, REQ-TT-035-09
- **Risks:** RISK-TT-035-01, RISK-TT-035-02, RISK-TT-035-03
- **Software items:** build and CI (`.github/workflows/ci.yml`), developer tooling (`.githooks/pre-push`, `scripts/pre_push.py`, `scripts/changes.py`, `Makefile`), class A (Tasks Tracker is not a medical device; see `docs/samd/config.md`)
- **Supersedes:** N/A

_Save as `docs/adr/<NNNN>-<slug>.md`. Once Accepted, never edit this file except to set the status to
`Superseded by ADR-NNNN` or `Deprecated`; record a changed decision in a new ADR._

## Context
On 2026-11-06 about 90% of the month's free GitHub Actions minutes were used. A CI run cost about 17
billed minutes, 11 of them the Playwright job, and every squash-merge to `main` ran the whole suite
again on a tree already tested in its PR. Docs-only pushes ran everything, and older runs of a PR were
not cancelled. The repository is private on a free plan, so required status checks are not available.

## Decision
We will run the Playwright suite on the developer's machine, before every push, through a versioned
pre-push hook (`.githooks/pre-push` → `scripts/pre_push.py`, installed with `make install-git-hooks`),
against the checkout's own compose stack, and `make check` will run everything CI runs plus e2e. CI will
run only on pull requests (and by hand), cancel older runs of the same ref, and run the backend and
frontend jobs only when their paths changed, decided by an in-repo, unit-tested `scripts/changes.py`
in one merged quick job (PR title, unit tests, changed paths). Screenshots are posted with
`make evidence` from the laptop.

## Alternatives considered
- Keep e2e in CI, only on PRs with a label: still the largest cost, and easy to forget.
- `dorny/paths-filter`: a third-party action with the workflow token for what 20 lines of Python do.
- Workflow-level `on.pull_request.paths`: checks that never start stay pending if they become required.
- A self-hosted runner on the laptop: no minutes, but a runner with repository access on a personal machine.

## Consequences
- CI costs about 4 to 5 billed minutes per full PR run, about 1 for docs-only, 0 for merges.
- Browser tests are enforced by the developer's hook, not by GitHub: `--no-verify`, `SKIP_E2E=1` or a
  missing hook can skip them (RISK-TT-035-01). G4 and the definition of done ask for `make check` and the
  evidence comment as proof.
- A push takes several minutes; Claude runs `git push` in the background.
- Each worktree needs its own stack on its own ports (TT-034) for the hook to test the right tree.
