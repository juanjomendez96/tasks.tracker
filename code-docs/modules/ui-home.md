---
title: "features/home"
summary: "Home: the greeting, Needs attention tiles, My tasks (grouped and folded), My projects, My numbers, Ideas and Claude, and Recent activity."
type: "module"
tags: ["module", "frontend", "feature"]
aliases: ["ui-home", "home UI"]
related: ["[[features/home]]", "[[architecture]]"]
source: ["frontend/src/features/home"]
updated: 2026-11-14
---

# frontend/src/features/home

[Source](../../frontend/src/features/home) · 9 files

## Responsibility

Home: the greeting, Needs attention tiles, My tasks (grouped and folded), My projects, My numbers, Ideas and Claude, and Recent activity.

## Files

| File | What it holds |
|---|---|
| [`Attention.tsx`](../../frontend/src/features/home/Attention.tsx) | Exports `ATTENTION`, `attentionOf`, `Attention`. |
| [`Block.tsx`](../../frontend/src/features/home/Block.tsx) | Exports `Block`, `blockAction`. |
| [`Home.tsx`](../../frontend/src/features/home/Home.tsx) | Exports `Home`, `MeRedirect`. |
| [`IdeasAndClaude.tsx`](../../frontend/src/features/home/IdeasAndClaude.tsx) | Exports `runTime`, `IdeasAndClaude`. |
| [`MyNumbers.tsx`](../../frontend/src/features/home/MyNumbers.tsx) | Exports `MyNumbers`. |
| [`MyTasks.tsx`](../../frontend/src/features/home/MyTasks.tsx) | Exports `AFFECTED`, `MyTasks`. |
| [`ProjectCards.tsx`](../../frontend/src/features/home/ProjectCards.tsx) | Exports `ProjectCards`. |
| [`RecentActivity.tsx`](../../frontend/src/features/home/RecentActivity.tsx) | Exports `RecentActivity`. |
| [`groups.ts`](../../frontend/src/features/home/groups.ts) | Exports `useFoldedGroups`. |

## Data and live updates

Server data goes through TanStack Query. Hooks and calls used here: `useBoardView`, `useDialogParam`, `useDraftText`, `useFoldedGroups`, `useHome`, `useInvalidating`, `useMe`, `useMyWork`, `useProjects`, `useSetSearchParam`, `createTask`, `moveTask`. Changes made elsewhere arrive over SSE and invalidate those queries (`src/lib/sse.ts`), so the page redraws without a reload.

## Permissions

The UI only reads the answers: what a person may do comes from the server (`my_role`, `access`, `refused` and similar fields), and every action is checked again in the services. A control is hidden or disabled for convenience, never as the rule.

## Tests

- [`e2e/tests/home.spec.ts`](../../e2e/tests/home.spec.ts)
- [`e2e/tests/home-groups.spec.ts`](../../e2e/tests/home-groups.spec.ts)
- [`e2e/tests/phone/home.spec.ts`](../../e2e/tests/phone/home.spec.ts)

## See also

- Feature guide: [home](../features/home.md)
- [Architecture](../architecture.md)
