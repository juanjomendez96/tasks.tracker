---
title: "Scope: TT-051 make evidence posts every screenshot after a push, not only the change's"
summary: "Change type: bug fix (released as fix:, patch). Ticket: TT-051. Bundled with TT-049 and TT-050 on fix/tt-049-051-tooling. Status: G1 approved by the main session on the maintainer's behalf (delegation, 2026-11-07)."
type: "spec"
status: "done"
tags: ["spec", "tt-051"]
aliases: ["TT-051"]
related: []
updated: 2026-11-07
---

# Scope: TT-051 make evidence posts every screenshot after a push, not only the change's

_Change type: bug fix (released as `fix:`, patch). Ticket: TT-051. Bundled with TT-049 and TT-050 on
`fix/tt-049-051-tooling`. Status: G1 approved by the main session on the maintainer's behalf
(delegation, 2026-11-07)._

## Goal
`make evidence` posts the screenshots of the branch's own browser tests, not the whole suite's.

## Problem report
- **Observed (PR #39):** 122 images in the evidence comment. For #40 and #41 the maintainer posted by
  hand with `--dir` and a folder of just the change's PNGs.
- **Cause:** `scripts/publish_evidence.py` keeps the PNGs written since HEAD was committed (TT-043). The
  pre-push hook runs the whole browser suite after the commit, so every screenshot is newer than HEAD.
- **Expected:** only the screenshots the branch's tests make, whatever ran after the commit.
- **Reproduce:** unit test of the selection with a folder of fresh PNGs from changed and unchanged specs.

## Decisions (taken by the building agent inside the ticket; G1 approved by the main session)
| # | Question | Options | Decision |
|---|---|---|---|
| D1 | What is "the change's own" | (a) the names passed to `evidence(page, "...")` in the e2e spec files changed on the branch (`git diff --name-only origin/main...<sha>`), read at `<sha>`; (b) names on the diff's added lines only | **(a)**, the ticket's example: a changed test that keeps its old screenshot still shows the change; (b) would drop it. |
| D2 | Names built from a template (`` `board-${id}-${mode}` ``) | (a) each `${...}` matches any text; (b) ignore them | **(a)**: two lines, and such tests exist (`theme.spec.ts`). |
| D3 | `--dir` | (a) an explicit `--dir` is the person's own selection: post every PNG in it; (b) apply the same filters | **(a)**: that is how it was used for #40 and #41 (a hand-picked folder), and the filters would refuse a screenshot the person chose on purpose. The default folder gets both filters. |
| D4 | The TT-043 freshness filter | (a) keep it for the default folder; (b) drop it | **(a)**: it still stops a stale PNG of a changed test from an older run. |

## In scope
- `scripts/publish_evidence.py` selection; `tests/test_publish_evidence.py`; CLAUDE.md and README evidence lines.

## Out of scope
- A dry-run flag, a `--base` option, or clearing `e2e/evidence` before runs.
- Changes to `e2e/helpers.ts` `evidence()`.

## Affected software items
| Item | Safety class | How it is affected |
|---|---|---|
| Developer tooling (`scripts/publish_evidence.py`) | A | Bug fix. |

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
