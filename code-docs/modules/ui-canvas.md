---
title: "features/canvas"
summary: "The project canvas: sticky notes and groups you pan and zoom, dragged with pointer events, with note comments and the turn into an idea or task."
type: "module"
tags: ["module", "frontend", "feature"]
aliases: ["ui-canvas", "canvas UI"]
related: ["[[features/canvas]]", "[[architecture]]"]
source: ["frontend/src/features/canvas"]
updated: 2026-11-14
---

# frontend/src/features/canvas

[Source](../../frontend/src/features/canvas) · 9 files

## Responsibility

The project canvas: sticky notes and groups you pan and zoom, dragged with pointer events, with note comments and the turn into an idea or task.

## Files

| File | What it holds |
|---|---|
| [`CanvasPage.tsx`](../../frontend/src/features/canvas/CanvasPage.tsx) | Exports `CanvasPage`. |
| [`GroupArea.tsx`](../../frontend/src/features/canvas/GroupArea.tsx) | Exports `GroupArea`. |
| [`NoteCard.tsx`](../../frontend/src/features/canvas/NoteCard.tsx) | Exports `NoteCard`. |
| [`NoteDialogs.tsx`](../../frontend/src/features/canvas/NoteDialogs.tsx) | Exports `MakeIdeaDialog`, `MakeTaskDialog`, `NoteThreadDialog`. |
| [`NoteMarkdown.tsx`](../../frontend/src/features/canvas/NoteMarkdown.tsx) | Exports `NoteMarkdown`. |
| [`Swatches.tsx`](../../frontend/src/features/canvas/Swatches.tsx) | Exports `Swatches`. |
| [`actions.ts`](../../frontend/src/features/canvas/actions.ts) | Exports `CanvasActions`, `CanvasContext`, `useCanvasContext`. |
| [`palette.ts`](../../frontend/src/features/canvas/palette.ts) | Exports `COLORS`, `colorOf`. |
| [`position.ts`](../../frontend/src/features/canvas/position.ts) | Exports `View`, `readPosition`, `writePosition`. |

## Data and live updates

Server data goes through TanStack Query. Hooks and calls used here: `useAllBoards`, `useCanvas`, `useCanvasContext`, `useDialogParam`, `useInvalidating`, `useNoteComments`, `useProjects`, `useSetSearchParam`, `addNoteComment`, `deleteComment`, `deleteGroup`, `deleteNote`, `noteToIdea`, `noteToTask`, `patchGroup`. Changes made elsewhere arrive over SSE and invalidate those queries (`src/lib/sse.ts`), so the page redraws without a reload.

## Permissions

The UI only reads the answers: what a person may do comes from the server (`my_role`, `access`, `refused` and similar fields), and every action is checked again in the services. A control is hidden or disabled for convenience, never as the rule.

## Tests

- [`e2e/tests/canvas.spec.ts`](../../e2e/tests/canvas.spec.ts)

## See also

- Feature guide: [canvas](../features/canvas.md)
- [Architecture](../architecture.md)
