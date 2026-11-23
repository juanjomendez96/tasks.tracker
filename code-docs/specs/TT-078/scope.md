---
title: "Scope: TT-078 The Users page is Administration, with Users and Access views"
summary: "Change type: UI wording, released as fix: (patch). Ticket: TT-078 (created by the maintainer). Status: G1 approved by the maintainer in advance (2026-11-23); see log.md."
type: "spec"
status: "done"
tags: ["spec", "tt-078"]
aliases: ["TT-078"]
related: []
updated: 2026-11-23
---

# Scope: TT-078 The Users page is Administration, with Users and Access views

_Change type: UI wording, released as `fix:` (patch). Ticket: TT-078 (created by the maintainer). Status: G1
approved by the maintainer in advance ("go full automatic, it is a small change", 2026-11-23); see log.md._

## Goal
The maintainer's words: "rename users to Administration, within there, have a naming convention, users and
access instead of people". The page application admins manage accounts on is called Administration wherever
it is named, and its two views are Users and Access.

## Decisions
| # | Question | Decision |
|---|---|---|
| D1 | Account menu | The item to `/admin/users` reads "Administration" (the group heading "Administration" stays); the trigger's page name and tooltip follow, since they come from the label. |
| D2 | ⌘K | The page row reads "Administration". There is no "Users" row. |
| D3 | The page | The `h1` is "Administration"; the view buttons read "Users" and "Access"; the search box is labelled "Search users". |
| D4 | Other visible wording | Sentences that name "the Users page" (`NoAdminWarning`, the New project dialog's hint) say "the Administration page". Prose about "a person" and the table's "Person" column stay. |
| D5 | Internals | The route `/admin/users`, `view=access`, the internal `"people"` view id, component and file names stay. |

## In scope
`UserMenu.tsx`, `CommandPalette.tsx`, `Users.tsx`, the two sentences of D4, the browser tests that name
them, CLAUDE.md and the feature guides and module page in `code-docs/`.

## Out of scope
The route and URL values, internal names, the Analytics **People** tab, project Settings → Members, the
"New user" button, and any backend change (docstrings and the MCP `create_project` description still say
"the Users page").

## Affected software items
`frontend/src/features/projects/{UserMenu,CommandPalette,NewProjectDialog}.tsx`,
`frontend/src/features/admin/{Users,access}.tsx`.

## Regulatory impact screen
Class A. Wording only: no component, storage, access path or API changes.
