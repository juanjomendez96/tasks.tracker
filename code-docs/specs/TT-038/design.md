---
title: "Design: TT-038"
summary: "Status: approved at G3 (Class A: one approval with G2). No ADR, no SOUP."
type: "spec"
status: "done"
tags: ["spec", "tt-038"]
aliases: ["TT-038"]
related: []
updated: 2026-11-07
---

# Design: TT-038

_Status: approved at G3 (Class A: one approval with G2). No ADR, no SOUP._

## Approach
- **`lib/queries.ts`:** `useIdeas(p, enabled = true)` passes `enabled` to `useQuery`.
- **`features/ideas/Ideas.tsx`:**
  ```ts
  const projectId = slug ? scoped?.id : pickedProject;
  // On a project route, ideas wait for that project's id: never the all-projects list (TT-038).
  const ready = !slug || projectId !== undefined;
  useIdeas({ project: projectId, status: tab, sort }, ready);
  useIdeas({ project: projectId }, ready);
  ```
  The "No open ideas" message also needs `ready`, so a waiting page shows nothing rather than "empty".
- **Not found** stays in `ProjectLayout` (the message every `/p/:slug` page shows); `Ideas` renders no
  list while it has no project, so it adds nothing of its own.
- **Tests:** `e2e/tests/ideas-scope.spec.ts`: projects A and B with one idea each; `page.route` holds back
  `GET /api/projects` 1.5 s and the page's `/api/ideas` requests are recorded; an unknown slug; `/ideas`.
  `evidence(page, "ideas-project-scoped")` and `evidence(page, "ideas-project-not-found")`.
- **Red first:** the tests pass on the base commit because `ProjectLayout` guards the outlet (scope.md).
  The failure is shown with a mutation of `ProjectLayout` (outlet mounted while loading and on not found),
  run against the old and the new `Ideas`, then reverted. Recorded in verification.md.

## Decisions
| Decision | Rationale | Rejected alternatives (one line each) | ADR |
|---|---|---|---|
| Guard in `Ideas` with `enabled`, keep the layout's guard | The page states its own invariant; one flag, no new component. | Tests only, no code: the page would still depend silently on its parent. A not-found message inside `Ideas`: duplicates the layout's and never shows today. `placeholderData` or suspense: more machinery for the same result. | |
| Mutation check for the red step | The bug is latent through the router, so a plain red run is impossible on main. | Mount `Ideas` outside the layout in a test-only route: production code for tests. A component test runner (Vitest): new SOUP for one test. | |

## Software items and interfaces
| Item | Change | Interface / contract | Requirements |
|---|---|---|---|
| `frontend/src/lib/queries.ts` | `useIdeas(p, enabled)` | | REQ-TT-038-01, 02 |
| `frontend/src/features/ideas/Ideas.tsx` | wait for the project id | | REQ-TT-038-01, 02, 03 |
| `e2e/tests/ideas-scope.spec.ts` | new | | REQ-TT-038-01 to 03 |

## SOUP changes
None.
