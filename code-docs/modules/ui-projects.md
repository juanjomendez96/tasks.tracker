---
title: "features/projects"
summary: "The app frame around a project: the sidebar, the project layout with its header and board menu, the new-project dialog, the account menu, the notifications bell and the command palette (search)."
type: "module"
tags: ["module", "frontend", "feature"]
aliases: ["ui-projects", "projects UI"]
related: ["[[features/projects-and-boards]]", "[[architecture]]"]
source: ["frontend/src/features/projects"]
updated: 2026-11-14
---

# frontend/src/features/projects

[Source](../../frontend/src/features/projects) · 6 files

## Responsibility

The app frame around a project: the sidebar, the project layout with its header and board menu, the new-project dialog, the account menu, the notifications bell and the command palette (search).

## Files

| File | What it holds |
|---|---|
| [`CommandPalette.tsx`](../../frontend/src/features/projects/CommandPalette.tsx) | Exports `CommandPalette`. |
| [`NewProjectDialog.tsx`](../../frontend/src/features/projects/NewProjectDialog.tsx) | Exports `NewProjectDialog`. |
| [`Notifications.tsx`](../../frontend/src/features/projects/Notifications.tsx) | Exports `ago`, `sentence`, `NotificationBell`. |
| [`ProjectLayout.tsx`](../../frontend/src/features/projects/ProjectLayout.tsx) | Exports `ProjectLayout`, `ProjectIndex`. |
| [`Sidebar.tsx`](../../frontend/src/features/projects/Sidebar.tsx) | Exports `Sidebar`. |
| [`UserMenu.tsx`](../../frontend/src/features/projects/UserMenu.tsx) | Renders the shared account menu and its read-only frontend version label. Vite reads the version from `frontend/package.json` at build time. |

## Data and live updates

Server data goes through TanStack Query. Hooks and calls used here: `useAllBoards`, `useCollapsed`, `useDebounced`, `useInvalidating`, `useMatch`, `useMe`, `useNotifications`, `usePeek`, `usePhone`, `usePreloadRoadmap`, `useProjects`, `useSearch`, `useSignOut`, `useTheme`, `createBoard`, `markNotificationsRead`. Changes made elsewhere arrive over SSE and invalidate those queries (`src/lib/sse.ts`), so the page redraws without a reload.

## Permissions

The UI only reads the answers: what a person may do comes from the server (`my_role`, `access`, `refused` and similar fields), and every action is checked again in the services. A control is hidden or disabled for convenience, never as the rule.

## Tests

- [Desktop version display](../../e2e/tests/app-version.spec.ts) and [phone version display](../../e2e/tests/phone/app-version.spec.ts)

- [`e2e/tests/projects.spec.ts`](../../e2e/tests/projects.spec.ts)
- [`e2e/tests/sidebar.spec.ts`](../../e2e/tests/sidebar.spec.ts)
- [`e2e/tests/user-menu.spec.ts`](../../e2e/tests/user-menu.spec.ts)
- [`e2e/tests/notifications.spec.ts`](../../e2e/tests/notifications.spec.ts)
- [`e2e/tests/search.spec.ts`](../../e2e/tests/search.spec.ts)
- [`e2e/tests/board-switcher.spec.ts`](../../e2e/tests/board-switcher.spec.ts)
- [`e2e/tests/phone/notifications.spec.ts`](../../e2e/tests/phone/notifications.spec.ts)

## See also

- Feature guide: [projects-and-boards](../features/projects-and-boards.md)
- [Architecture](../architecture.md)
