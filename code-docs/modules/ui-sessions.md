---
title: "features/sessions"
summary: "The Sessions page: Claude Code sessions with their background agents nested and foldable, and the notes and tasks of each."
type: "module"
tags: ["module", "frontend", "feature"]
aliases: ["ui-sessions", "sessions UI"]
related: ["[[features/claude-sessions]]", "[[architecture]]"]
source: ["frontend/src/features/sessions"]
updated: 2026-11-14
---

# frontend/src/features/sessions

[Source](../../frontend/src/features/sessions) · 2 files

## Responsibility

The Sessions page: Claude Code sessions with their background agents nested and foldable, and the notes and tasks of each.

## Files

| File | What it holds |
|---|---|
| [`Sessions.tsx`](../../frontend/src/features/sessions/Sessions.tsx) | Exports `STATUS_LABEL`, `STATUS_TONE`, `Sessions`. |
| [`expanded.ts`](../../frontend/src/features/sessions/expanded.ts) | Exports `useAgentsExpanded`. |

## Data and live updates

Server data goes through TanStack Query. Hooks and calls used here: `useAgentsExpanded`, `useMe`, `useProjects`, `useSession`, `useSessions`, `useSetSearchParam`. Changes made elsewhere arrive over SSE and invalidate those queries (`src/lib/sse.ts`), so the page redraws without a reload.

## Permissions

The UI only reads the answers: what a person may do comes from the server (`my_role`, `access`, `refused` and similar fields), and every action is checked again in the services. A control is hidden or disabled for convenience, never as the rule.

## Tests

- [`e2e/tests/sessions.spec.ts`](../../e2e/tests/sessions.spec.ts)
- [`e2e/tests/sessions-agents.spec.ts`](../../e2e/tests/sessions-agents.spec.ts)
- [`e2e/tests/phone/sessions.spec.ts`](../../e2e/tests/phone/sessions.spec.ts)

## See also

- Feature guide: [claude-sessions](../features/claude-sessions.md)
- [Architecture](../architecture.md)
