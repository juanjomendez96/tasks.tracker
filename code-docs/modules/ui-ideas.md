---
title: "features/ideas"
summary: "The Ideas list and status board, the idea dialog, the new idea and promote dialogs, and the status badge logic shared by all of them."
type: "module"
tags: ["module", "frontend", "feature"]
aliases: ["ui-ideas", "ideas UI"]
related: ["[[features/ideas]]", "[[architecture]]"]
source: ["frontend/src/features/ideas"]
updated: 2026-11-14
---

# frontend/src/features/ideas

[Source](../../frontend/src/features/ideas) · 7 files

## Responsibility

The Ideas list and status board, the idea dialog, the new idea and promote dialogs, and the status badge logic shared by all of them.

## Files

| File | What it holds |
|---|---|
| [`IdeaDialog.tsx`](../../frontend/src/features/ideas/IdeaDialog.tsx) | Exports `IdeaDialog`. |
| [`IdeaParts.tsx`](../../frontend/src/features/ideas/IdeaParts.tsx) | Exports `IdeaNumber`, `IdeaPreview`, `Progress`. |
| [`Ideas.tsx`](../../frontend/src/features/ideas/Ideas.tsx) | Exports `Ideas`. |
| [`IdeasBoard.tsx`](../../frontend/src/features/ideas/IdeasBoard.tsx) | Exports `IdeasBoard`. |
| [`NewIdeaDialog.tsx`](../../frontend/src/features/ideas/NewIdeaDialog.tsx) | Exports `NewIdeaDialog`. |
| [`PromoteDialog.tsx`](../../frontend/src/features/ideas/PromoteDialog.tsx) | Exports `PromoteDialog`. |
| [`status.tsx`](../../frontend/src/features/ideas/status.tsx) | Exports `DisplayStatus`, `TINT`, `STATUSES`, `ORDER`, `displayStatus`, `StatusBadge`, `StatusMenu` and 1 more. |

## Data and live updates

Server data goes through TanStack Query. Hooks and calls used here: `useAllBoards`, `useBoardView`, `useDialogParam`, `useDraftText`, `useDraggable`, `useDroppable`, `useFields`, `useIdea`, `useIdeaCounts`, `useIdeaInventors`, `useIdeas`, `useInvalidating`, `useMe`, `usePhone`, `useProjects`, `useSensor`, `useSensors`, `useSetSearchParam`, `useStatusChange`, `createIdea`, `deleteIdea`, `promoteIdea`, `updateIdea`. Changes made elsewhere arrive over SSE and invalidate those queries (`src/lib/sse.ts`), so the page redraws without a reload.

## Permissions

The UI only reads the answers: what a person may do comes from the server (`my_role`, `access`, `refused` and similar fields), and every action is checked again in the services. A control is hidden or disabled for convenience, never as the rule.

## Tests

- [`e2e/tests/ideas.spec.ts`](../../e2e/tests/ideas.spec.ts)
- [`e2e/tests/ideas-scope.spec.ts`](../../e2e/tests/ideas-scope.spec.ts)
- [`e2e/tests/idea-board.spec.ts`](../../e2e/tests/idea-board.spec.ts)
- [`e2e/tests/idea-fields.spec.ts`](../../e2e/tests/idea-fields.spec.ts)
- [`e2e/tests/idea-inventor.spec.ts`](../../e2e/tests/idea-inventor.spec.ts)
- [`e2e/tests/idea-number.spec.ts`](../../e2e/tests/idea-number.spec.ts)
- [`e2e/tests/idea-status.spec.ts`](../../e2e/tests/idea-status.spec.ts)
- [`e2e/tests/phone/idea-board.spec.ts`](../../e2e/tests/phone/idea-board.spec.ts)

## See also

- Feature guide: [ideas](../features/ideas.md)
- [Architecture](../architecture.md)
