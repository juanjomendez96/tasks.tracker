---
title: "features/settings"
summary: "Project settings: general, boards, columns, rules, fields, tags, members and project activity."
type: "module"
tags: ["module", "frontend", "feature"]
aliases: ["ui-settings", "settings UI"]
related: ["[[features/projects-and-boards]]", "[[architecture]]"]
source: ["frontend/src/features/settings"]
updated: 2026-11-14
---

# frontend/src/features/settings

[Source](../../frontend/src/features/settings) · 3 files

## Responsibility

Project settings: general, boards, columns, rules, fields, tags, members and project activity.

## Files

| File | What it holds |
|---|---|
| [`Members.tsx`](../../frontend/src/features/settings/Members.tsx) | Exports `Members`. |
| [`ProjectActivity.tsx`](../../frontend/src/features/settings/ProjectActivity.tsx) | Exports `ProjectActivity`. |
| [`Settings.tsx`](../../frontend/src/features/settings/Settings.tsx) | Exports `Settings`. |

## Data and live updates

Server data goes through TanStack Query. Hooks and calls used here: `useAllBoards`, `useBoardView`, `useCandidates`, `useFields`, `useInvalidating`, `useMembers`, `useProjectActivity`, `useProjects`, `useRulesDraft`, `useSensor`, `useSensors`, `useSortable`, `addColumn`, `addMember`, `clearBoardRole`, `clearTagColor`, `createBoard`, `createField`, `deleteBoard`, `deleteColumn`, `deleteField`, `deleteProject`, `removeMember`, `reorderBoards`, `reorderColumns`. Changes made elsewhere arrive over SSE and invalidate those queries (`src/lib/sse.ts`), so the page redraws without a reload.

## Permissions

The UI only reads the answers: what a person may do comes from the server (`my_role`, `access`, `refused` and similar fields), and every action is checked again in the services. A control is hidden or disabled for convenience, never as the rule.

## Tests

- [`e2e/tests/members.spec.ts`](../../e2e/tests/members.spec.ts)
- [`e2e/tests/projects.spec.ts`](../../e2e/tests/projects.spec.ts)

## See also

- Feature guide: [projects-and-boards](../features/projects-and-boards.md)
- [Architecture](../architecture.md)
