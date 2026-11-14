---
title: "features/board"
summary: "The board and the parts of the task and idea dialogs: lanes and cards with drag and drop, column options and rules, the filter bar, the click-to-edit controls (`Inline.tsx`), subtasks, links, comments with mentions, images and drafts."
type: "module"
tags: ["module", "frontend", "feature"]
aliases: ["ui-board", "board UI"]
related: ["[[features/projects-and-boards]]", "[[architecture]]"]
source: ["frontend/src/features/board"]
updated: 2026-11-14
---

# frontend/src/features/board

[Source](../../frontend/src/features/board) · 22 files

## Responsibility

The board and the parts of the task and idea dialogs: lanes and cards with drag and drop, column options and rules, the filter bar, the click-to-edit controls (`Inline.tsx`), subtasks, links, comments with mentions, images and drafts.

## Files

| File | What it holds |
|---|---|
| [`Board.tsx`](../../frontend/src/features/board/Board.tsx) | Exports `Board`. |
| [`ColumnOptions.tsx`](../../frontend/src/features/board/ColumnOptions.tsx) | Exports `ColumnOptions`. |
| [`ColumnRules.tsx`](../../frontend/src/features/board/ColumnRules.tsx) | Exports `useRulesDraft`, `RulesDraft`, `RulesSaveBar`, `RuleHistory`, `RulesEditor`, `ColumnRulesList`. |
| [`ColumnSwitcher.tsx`](../../frontend/src/features/board/ColumnSwitcher.tsx) | Exports `ColumnSwitcher`. |
| [`DraftParts.tsx`](../../frontend/src/features/board/DraftParts.tsx) | Exports `DRAFT_BUTTON`, `DRAFT_QUIET`, `DraftBadge`, `DraftStatus`, `ChangedElsewhere`, `DraftNotes`, `DraftPanel` and 2 more. |
| [`FieldInput.tsx`](../../frontend/src/features/board/FieldInput.tsx) | Exports `inputClass`, `FieldInput`. |
| [`FilterBar.tsx`](../../frontend/src/features/board/FilterBar.tsx) | Exports `FilterBar`. |
| [`Images.tsx`](../../frontend/src/features/board/Images.tsx) | Exports `IMAGE_TYPES`, `OWN_IMAGE`, `useImageInsert`, `AddImageButton`, `ImageStatus`, `MarkdownImage`. |
| [`Inline.tsx`](../../frontend/src/features/board/Inline.tsx) | Exports `InlineText`, `InlineMarkdown`, `PickBadge`, `InlineAdd`. |
| [`InlineField.tsx`](../../frontend/src/features/board/InlineField.tsx) | Exports `InlineField`. |
| [`Lane.tsx`](../../frontend/src/features/board/Lane.tsx) | Exports `Lane`. |
| [`MarkdownBlock.tsx`](../../frontend/src/features/board/MarkdownBlock.tsx) | Exports `MarkdownBlock`. |
| [`PullRequestLink.tsx`](../../frontend/src/features/board/PullRequestLink.tsx) | Exports `PullRequestLink`. |
| [`TaskCard.tsx`](../../frontend/src/features/board/TaskCard.tsx) | Exports `TagChip`, `initials`, `AssigneeBadge`, `CardBody`, `TaskCard`. |
| [`TaskComments.tsx`](../../frontend/src/features/board/TaskComments.tsx) | Exports `CommentThread`, `TaskComments`. |
| [`TaskDialog.tsx`](../../frontend/src/features/board/TaskDialog.tsx) | Exports `TaskDialog`. |
| [`TaskLayout.tsx`](../../frontend/src/features/board/TaskLayout.tsx) | Exports `TaskColumns`, `SideSection`, `TaskBar`. |
| [`TaskLinksEditor.tsx`](../../frontend/src/features/board/TaskLinksEditor.tsx) | Exports `TaskLinksEditor`, `PullRequestsEditor`. |
| [`TaskSubtasks.tsx`](../../frontend/src/features/board/TaskSubtasks.tsx) | Exports `TaskSubtasks`. |
| [`collapsed.ts`](../../frontend/src/features/board/collapsed.ts) | Exports `useCollapsedColumns`. |
| [`context.ts`](../../frontend/src/features/board/context.ts) | Exports `BoardContextValue`, `BoardContext`, `useBoardContext`. |
| [`useDraft.ts`](../../frontend/src/features/board/useDraft.ts) | Exports `useDrafts`, `useDraftCount`, `DraftState`, `useDraft`, `DraftField`, `useDraftText`. |

## Data and live updates

Server data goes through TanStack Query. Hooks and calls used here: `useAssignees`, `useBoardContext`, `useBoardView`, `useCollapsedColumns`, `useDebounced`, `useDialogParam`, `useDraft`, `useDraftCount`, `useDraftText`, `useDrafts`, `useDroppable`, `useImageInsert`, `useInvalidating`, `useMe`, `useMentionPicker`, `useMentionable`, `useMilestones`, `useMoveTask`, `useOptimistic`, `usePhone`, `useProjects`, `useRulesDraft`, `useSensor`, `useSensors`, `useSortable`. Changes made elsewhere arrive over SSE and invalidate those queries (`src/lib/sse.ts`), so the page redraws without a reload.

## Permissions

The UI only reads the answers: what a person may do comes from the server (`my_role`, `access`, `refused` and similar fields), and every action is checked again in the services. A control is hidden or disabled for convenience, never as the rule.

## Tests

- [`e2e/tests/board-columns.spec.ts`](../../e2e/tests/board-columns.spec.ts)
- [`e2e/tests/columns.spec.ts`](../../e2e/tests/columns.spec.ts)
- [`e2e/tests/column-rules.spec.ts`](../../e2e/tests/column-rules.spec.ts)
- [`e2e/tests/board-switcher.spec.ts`](../../e2e/tests/board-switcher.spec.ts)
- [`e2e/tests/task-dialog.spec.ts`](../../e2e/tests/task-dialog.spec.ts)
- [`e2e/tests/subtasks.spec.ts`](../../e2e/tests/subtasks.spec.ts)
- [`e2e/tests/comments.spec.ts`](../../e2e/tests/comments.spec.ts)
- [`e2e/tests/markdown.spec.ts`](../../e2e/tests/markdown.spec.ts)
- [`e2e/tests/images.spec.ts`](../../e2e/tests/images.spec.ts)
- [`e2e/tests/drafts.spec.ts`](../../e2e/tests/drafts.spec.ts)
- [`e2e/tests/drafts-store.spec.ts`](../../e2e/tests/drafts-store.spec.ts)
- [`e2e/tests/drafts-new.spec.ts`](../../e2e/tests/drafts-new.spec.ts)
- [`e2e/tests/drafts-contrast.spec.ts`](../../e2e/tests/drafts-contrast.spec.ts)
- [`e2e/tests/url-filters.spec.ts`](../../e2e/tests/url-filters.spec.ts)
- [`e2e/tests/phone/column-rules.spec.ts`](../../e2e/tests/phone/column-rules.spec.ts)
- [`e2e/tests/phone/images.spec.ts`](../../e2e/tests/phone/images.spec.ts)
- [`e2e/tests/phone/drafts.spec.ts`](../../e2e/tests/phone/drafts.spec.ts)

## See also

- Feature guide: [projects-and-boards](../features/projects-and-boards.md)
- [Architecture](../architecture.md)
