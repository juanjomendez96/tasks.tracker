---
title: "Scope: TT-044 Column options save every WIP limit change, whatever the refetch timing"
summary: "Change type: bug fix (bundled with TT-045 in one PR, released as fix:). Ticket: TT-044. Status: approved at G1 (see log.md)."
type: "spec"
status: "done"
tags: ["spec", "tt-044"]
aliases: ["TT-044"]
related: []
updated: 2026-11-07
---

# Scope: TT-044 Column options save every WIP limit change, whatever the refetch timing

_Change type: bug fix (bundled with TT-045 in one PR, released as `fix:`). Ticket: TT-044. Status: approved at G1 (see log.md)._

## Goal
Every WIP limit change a project admin makes in a column's options dialog is saved, even when the
board has not refetched the previous save yet.

## Problem report
- **Observed (TT-039, `board-columns.spec.ts` under load):** set the WIP limit to 3, then clear it before
  the board query has refetched: the clear sends no PATCH and the limit stays 3.
- **Cause:** `ColumnOptions.tsx` `saveWip` compares the input with `column.wip_limit` from the board
  query. Until the refetch lands that is still the old value (null), so clearing looks like "no change".
- **Expected:** the clear is sent (`PATCH {"wip_limit": null}`) and the server ends with no limit.
- **How to reproduce:** hold the board's GET (`page.route`) after the page has loaded, set 3, blur,
  clear, blur: only one PATCH goes out.

## In scope
- `saveWip` compares with the last value the dialog saved (or the board's value when that changes).
- A Playwright regression test that holds the board refetch, with an `evidence()` screenshot.
- The TT-039 workaround in TEST-TT-014-03 (wait for the lane to show the limit) stays: it is harmless.

## Out of scope
- Optimistic updates of the board cache, or changing the colour, done and move controls (they do not
  compare with the board's copy, so they always send).
- Debouncing or batching column PATCHes.
- Any backend change.

## Affected software items
| Item | Safety class | How it is affected |
|---|---|---|
| Frontend (`features/board/ColumnOptions.tsx`) | A | The WIP limit's "unchanged" check. |
| Backend, database | A | None. |

## Regulatory impact screen
| Question | Answer | Notes |
|---|---|---|
| Can this change affect patient safety or a clinical output? (ISO 14971) | no | Not a medical device. |
| Does it change how personal or health data is collected, stored, shared or deleted? (GDPR) | no | |
| Does it touch authentication, authorization, secrets, network exposure or logging? (ISO 27001) | no | |
| Does it create, change or delete a GxP record or its audit trail? (ALCOA+) | no | The history now also records the clear, as it should. |
| Does it add or update third-party software (SOUP)? (IEC 62304) | no | |
| Does it change user-facing behavior, labeling or instructions for use? | yes | A change that was lost is now saved. |

## Safety impact
None.
