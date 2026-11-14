---
title: "Scope: TT-043 make evidence cannot push: the pre-push wrapper looks for prepush.py in the evidence worktree"
summary: "Change type: bug fix (released as fix:, patch). Ticket: TT-043. Ships on TT-039's branch and PR (test tooling, to save CI minutes). Status: G1 approved by the main session on the maintainer's behalf (overnight delegation,."
type: "spec"
status: "done"
tags: ["spec", "tt-043"]
aliases: ["TT-043"]
related: []
updated: 2026-11-07
---

# Scope: TT-043 make evidence cannot push: the pre-push wrapper looks for pre_push.py in the evidence worktree

_Change type: bug fix (released as `fix:`, patch). Ticket: TT-043. Ships on TT-039's branch and PR (test
tooling, to save CI minutes). Status: G1 approved by the main session on the maintainer's behalf
(overnight delegation, 2026-11-07)._

## Goal
`make evidence` posts the screenshots again, and does not rerun the whole browser suite to do it.

## Problem report
- **Observed (PR #35, 2026-11-07):** `make evidence` fails at its push with
  `python3: can't open file '.../pr-evidence-XXXX/scripts/pre_push.py'` and `failed to push some refs`.
- **Cause:** `core.hooksPath` is absolute (`<repo>/.githooks`); `scripts/publish_evidence.py` pushes from a
  temporary worktree of the orphan `pr-evidence` branch; `.githooks/pre-push` runs
  `python3 "$(git rev-parse --show-toplevel)/scripts/pre_push.py"`, and that top level has no `scripts/`.
  `pre_push.py` would skip `refs/heads/pr-evidence`, but never runs.
- **Also:** `make evidence` depends on `e2e`, so it reruns the whole suite (about 6 minutes) right after
  the hook ran it on the same commit; under load two drag tests failed and nothing was posted.
- **Expected:** the push from the evidence worktree passes the hook; `make evidence` publishes the
  screenshots already taken.
- **Reproduce:** unit test running the wrapper in a git checkout without `scripts/pre_push.py`.

## Decisions (taken by the building agent inside the ticket; G1 approved by the main session)
| # | Question | Options | Decision |
|---|---|---|---|
| D1 | Missing script | (a) the wrapper exits 0 when `scripts/pre_push.py` is missing; (b) `publish_evidence.py` pushes with `--no-verify` | **(a)**, as the ticket says: it fixes any checkout without the script, and the hook stays in charge. |
| D2 | `make evidence` and e2e | (a) `evidence` only publishes; `make e2e evidence` runs both; (b) a new `evidence-publish` target | **(a)** (KISS): one target, and make already chains targets. |
| D3 | Stale screenshots, once e2e is not rerun | (a) post only the PNGs written since HEAD was committed, and say to run `make e2e evidence` when there are none; (b) post whatever is in the folder | **(a)**: otherwise a leftover from an older run, or from a deleted test, would be posted as this commit's evidence. |

## In scope
- `.githooks/pre-push`: exit 0 without the script; otherwise unchanged.
- `Makefile` `evidence` without the `e2e` prerequisite; `publish_evidence.py` posts only fresh PNGs.
- Docs: README (browser tests and evidence), CLAUDE.md.

## Out of scope
- Changing `pre_push.py` (TT-042 just changed it on main) or `core.hooksPath`.
- Making the two drag tests robust: handled in TT-039 (its D9 and the canvas fix).

## Affected software items
| Item | Safety class | How it is affected |
|---|---|---|
| Developer tooling (`.githooks/pre-push`, `scripts/publish_evidence.py`, `Makefile`) | A | Bug fix. |

## Regulatory impact screen
| Question | Answer | Notes |
|---|---|---|
| Can this change affect patient safety or a clinical output? (ISO 14971) | no | Not a medical device. |
| Does it change how personal or health data is collected, stored, shared or deleted? (GDPR) | no | |
| Does it touch authentication, authorization, secrets, network exposure or logging? (ISO 27001) | no | |
| Does it create, change or delete a GxP record or its audit trail? (ALCOA+) | no | |
| Does it add or update third-party software (SOUP)? (IEC 62304) | no | |
| Does it change user-facing behavior, labeling or instructions for use? | no | Developer workflow; docs updated. |

## Safety impact
None.
