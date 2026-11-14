---
title: "features/me"
summary: "One redirect: `/me/personal` opens the person's personal project, made on first use."
type: "module"
tags: ["module", "frontend", "feature"]
aliases: ["ui-me", "me UI"]
related: ["[[features/assignee-and-personal-projects]]", "[[architecture]]"]
source: ["frontend/src/features/me"]
updated: 2026-11-14
---

# frontend/src/features/me

[Source](../../frontend/src/features/me) · 1 files

## Responsibility

One redirect: `/me/personal` opens the person's personal project, made on first use.

## Files

| File | What it holds |
|---|---|
| [`PersonalRedirect.tsx`](../../frontend/src/features/me/PersonalRedirect.tsx) | Exports `PersonalRedirect`. |

## Data and live updates

Server data goes through TanStack Query. Hooks and calls used here: none of its own (it reads shared hooks). Changes made elsewhere arrive over SSE and invalidate those queries (`src/lib/sse.ts`), so the page redraws without a reload.

## Permissions

The UI only reads the answers: what a person may do comes from the server (`my_role`, `access`, `refused` and similar fields), and every action is checked again in the services. A control is hidden or disabled for convenience, never as the rule.

## Tests

- [`e2e/tests/assignee.spec.ts`](../../e2e/tests/assignee.spec.ts)

## See also

- Feature guide: [assignee-and-personal-projects](../features/assignee-and-personal-projects.md)
- [Architecture](../architecture.md)
