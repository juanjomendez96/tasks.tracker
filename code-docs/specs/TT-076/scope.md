---
title: "Scope: TT-076 make evidence: a network failure is not \"no pr-evidence branch\""
summary: "Change type: bug fix (fix:, patch). Ticket: TT-076. Status: G1 approved by the maintainer (task description, 2026-11-13)."
type: "spec"
status: "done"
tags: ["spec", "tt-076"]
aliases: ["TT-076"]
related: []
updated: 2026-11-13
---

# Scope: TT-076 make evidence: a network failure is not "no pr-evidence branch"

_Change type: bug fix (`fix:`, patch). Ticket: TT-076. Status: G1 approved by the maintainer (task description, 2026-11-13)._

## Goal
`make evidence` creates the first-time orphan branch only when GitHub says the branch is missing, and never leaves a stray local branch or temporary worktree behind.

## Problem report
- **Observed:** `git ls-remote --exit-code --heads origin pr-evidence` exits 2 (branch missing) or 128 (network failure). The script treats every non-zero as "missing", runs `git checkout --orphan pr-evidence` and commits, which creates a LOCAL `pr-evidence` branch. Every later run fails with "a branch named 'pr-evidence' already exists". A failure inside `prepare_worktree` happens before the `try/finally`, so the worktree in `$TMPDIR` leaks.
- **Expected:** exit 2 = first time; any other non-zero = stop with a clear message and create nothing; the worktree is removed on every failure; no local `pr-evidence` branch remains after the first-time path.

## In scope
`scripts/publish_evidence.py`, `tests/test_publish_evidence.py`.

## Out of scope
Retries, changing the PR comment, `--dir` selection.

## Affected software items
| Item | Safety class | How it is affected |
|---|---|---|
| Developer tooling (`scripts/publish_evidence.py`) | A | Bug fix. |

## Regulatory impact screen
All six questions (patient safety, personal data, auth/network exposure/logging, GxP records, SOUP, user-facing labeling): no. Developer workflow only.

## Safety impact
None.
