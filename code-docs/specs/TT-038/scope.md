---
title: "Scope: TT-038 A project's Ideas page shows only that project's ideas"
summary: "Change type: bug fix (released as fix:, patch). Ticket: TT-038. Status: approved at G1 (see log.md). Scope narrowed by the maintainer on 2026-11-07 (ticket description)."
type: "spec"
status: "done"
tags: ["spec", "tt-038"]
aliases: ["TT-038"]
related: []
updated: 2026-11-07
---

# Scope: TT-038 A project's Ideas page shows only that project's ideas

_Change type: bug fix (released as `fix:`, patch). Ticket: TT-038. Status: approved at G1 (see log.md)._
_Scope narrowed by the maintainer on 2026-11-07 (ticket description)._

## Goal
`/p/:slug/ideas` never asks for or shows ideas without that project's id: no all-projects flash while the
projects load, and an unknown or not visible slug shows not found with no ideas fetched. `/ideas` is
unchanged.

## Problem report
- **Reported:** `features/ideas/Ideas.tsx` computes `projectId = slug ? scoped?.id : pickedProject`. While
  `useProjects()` is loading, or when the slug matches no visible project, `scoped` is undefined, so a project
  route would call `useIdeas({ project: undefined })`, which is the all-projects list.
- **Reproduction attempt (2026-11-07, stack `tt-038`, `GET /api/projects` held back 1.5 s with `page.route`):**
  not reproduced through the router. `ProjectLayout` (the parent route of every `/p/:slug/*` page) renders
  "Loading…" until the projects arrive and "There is no project called “…”" for an unknown slug, and mounts
  the `Outlet` (so `Ideas`) only once the project is found. It has done so since the first commit. Every
  `/api/ideas` request seen carried `project=<id>`, and none was made for an unknown slug.
- **So the hazard is latent:** `Ideas` itself relies on its parent for the guarantee. Moving the page, or
  changing the layout's loading branch, would bring the flash and the fallback straight back. Shown with a
  mutation check (verification.md): with `ProjectLayout` mounting the outlet while loading and on not found,
  the current `Ideas` asks for and shows every project's ideas.
- **Expected:** as in Goal, guaranteed by the page itself and locked in by browser tests.

## In scope
- `Ideas.tsx`: on a project route, the ideas queries wait for the project's id (`enabled`), and the empty
  message is not shown while waiting. `useIdeas` takes an `enabled` flag.
- Playwright tests: delayed projects never show another project's idea; unknown slug shows not found and
  fetches no ideas; `/ideas` still shows both projects' ideas. Evidence screenshots.

## Out of scope
- A `?project=` URL parameter for the `/ideas` picker.
- Any backend change (`services/ideas.list_ideas` already scopes and returns 404).
- A not-found message of its own inside `Ideas` (the layout's message is the project's other pages' one).
- Any other page under `/p/:slug` (they share the same layout guard).

## Affected software items
| Item | Safety class | How it is affected |
|---|---|---|
| Frontend (`features/ideas/Ideas.tsx`, `lib/queries.ts`) | A | Ideas queries wait for the project id on a project route. |
| Backend, database | A | None. |

## Regulatory impact screen
| Question | Answer | Notes |
|---|---|---|
| Can this change affect patient safety or a clinical output? (ISO 14971) | no | Not a medical device. |
| Does it change how personal or health data is collected, stored, shared or deleted? (GDPR) | no | |
| Does it touch authentication, authorization, secrets, network exposure or logging? (ISO 27001) | no | Access is still decided by the server; the list shown is narrowed, never widened. |
| Does it create, change or delete a GxP record or its audit trail? (ALCOA+) | no | |
| Does it add or update third-party software (SOUP)? (IEC 62304) | no | |
| Does it change user-facing behavior, labeling or instructions for use? | no | Same screens; only a latent wrong list is ruled out. |

## Safety impact
None.
