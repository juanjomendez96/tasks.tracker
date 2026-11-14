---
title: "Design: TT-044"
summary: "Status: approved at G3 (Class A: one approval with G2). No ADR, no SOUP."
type: "spec"
status: "done"
tags: ["spec", "tt-044"]
aliases: ["TT-044"]
related: []
updated: 2026-11-07
---

# Design: TT-044

_Status: approved at G3 (Class A: one approval with G2). No ADR, no SOUP._

## Approach
- `ColumnOptions.tsx`: a ref `saved` holds the last WIP limit the dialog knows the server has: set from
  `column.wip_limit` whenever the board's value changes (the same effect that resets the input), and set
  to `next` when the dialog sends a PATCH. `saveWip` compares with `saved.current`, not with
  `column.wip_limit`. On a failed PATCH the ref goes back to the board's value, so the next blur retries.
- Test (`e2e/tests/board-columns.spec.ts`): after the board has loaded, `page.route` holds every GET of
  the board; set 3, blur, wait for the PATCH, clear, blur, blur again; expect exactly a second PATCH with
  `null`; release the held requests; the API has no limit and the lane no "(limit". Screenshot
  `column-wip-cleared`.

## Decisions
| Decision | Rationale | Rejected alternatives (one line each) | ADR |
|---|---|---|---|
| Compare with the last saved value (a ref) | One line of state, local to the dialog; the task names it. | Write the board cache on success (`setQueryData`): touches the shared board query for one field. Always send on blur: a PATCH and a history row for every unchanged blur. | |

## Software items and interfaces
| Item | Change | Interface / contract | Requirements |
|---|---|---|---|
| `frontend/src/features/board/ColumnOptions.tsx` | `saved` ref in `saveWip` | none | REQ-TT-044-01 |
| `e2e/tests/board-columns.spec.ts` | one test | | REQ-TT-044-01 |

## SOUP changes
None.
