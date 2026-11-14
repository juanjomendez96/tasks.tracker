---
title: "Scope: TT-040 More themes, picked from a menu on the user's name"
summary: "Change type: enhancement (released as fix:, patch, per the maintainer's standing rule). Ticket: TT-040. Status: approved at G1 (see log.md)."
type: "spec"
status: "done"
tags: ["spec", "tt-040"]
aliases: ["TT-040"]
related: []
updated: 2026-11-07
---

# Scope: TT-040 More themes, picked from a menu on the user's name

_Change type: enhancement (released as `fix:`, patch, per the maintainer's standing rule). Ticket: TT-040.
Status: approved at G1 (see log.md)._

## Goal
The sidebar footer is one user button. It opens a menu with every colour theme, Light / Dark / System
mode, a Security link and Sign out, both in the open sidebar and in the collapsed rail. Five new
themes join the three there are. The choice is saved on the account, so it follows the person across
devices.

## In scope
- **User menu** (`features/projects/UserMenu.tsx`, on `components/ui/dropdown-menu.tsx`, ADR-0010):
  trigger with initials and username (initials only in the rail), named "Account and theme: username";
  "Signed in as **username**" and the application role; a Theme radio group with a swatch per preset;
  a Mode radio group Light / Dark / System; Security; Sign out.
- **Removed from the sidebar:** the theme row (`<select>` and Sun/Moon button), the username/Sign out
  block, and the Security link in Workspace (it moves into the menu).
- **Five new presets** in `theme.css`: High contrast, Warm, Forest, Ocean, Mono. Original palettes,
  each a full colour token set for light and for dark.
- **Mode System** (new, the default): follows `prefers-color-scheme`, live.
- **Saved on the account (maintainer's decision D1):** a `preferences` JSONB column on `users`, one
  migration, `GET` / `PATCH /api/me/preferences` for the signed-in person's own preferences, validated
  against the known presets and modes. `localStorage` stays as a guarded cache so the page paints the
  right theme before the account answers and on the sign-in page; the account value wins once loaded.
- **Contrast test:** every preset × mode keeps ink on its backgrounds at 4.5:1 or more (7:1 for High
  contrast), read from `theme.css`.
- Playwright tests and evidence; CLAUDE.md "Colours" and sidebar notes.

## Out of scope
- Custom user-made themes or a colour editor; per-project themes (projects already have an accent).
- Font and density settings; scheduled light/dark switching.
- Other account preferences (the column holds only `theme` and `mode`; nothing else is accepted).
- Pushing a theme change live to the person's other open tabs or devices (SSE): they pick it up on
  their next load.
- MCP tools for preferences (users are out of MCP, TT-030).
- Recording a preference change in the activity log or as a security event.

## Decisions (G1)
| # | Question | Decision |
|---|---|---|
| D1 | Where the choice is kept | On the account (maintainer), with `localStorage` as a cache for the first paint and the sign-in page. |
| D2 | Default mode | System. |
| D3 | Security link | Moves into the user menu; the Workspace nav no longer lists it. |
| D4 | New presets | High contrast (`contrast`), Warm (`warm`), Forest (`forest`), Ocean (`ocean`), Mono (`mono`). |

## Affected software items
| Item | Safety class | How it is affected |
|---|---|---|
| Frontend (`Sidebar.tsx`, new `UserMenu.tsx`, new `lib/theme.ts`, `theme.css`, `main.tsx`) | A | New menu, presets, theme state. |
| Backend (`models.User`, new `services/preferences.py`, new `api/me.py`, schemas) | A | One column, two routes. |
| Database | A | Migration 0017: `users.preferences` JSONB, default `{}`. |

## Regulatory impact screen
| Question | Answer | Notes |
|---|---|---|
| Can this change affect patient safety or a clinical output? (ISO 14971) | no | Not a medical device. |
| Does it change how personal or health data is collected, stored, shared or deleted? (GDPR) | yes (minor) | A display preference is stored with the account. Not sensitive; only the person reads or writes it. |
| Does it touch authentication, authorization, secrets, network exposure or logging? (ISO 27001) | yes (minor) | Two new routes behind `current_principal`, own account only. Sign out moves into a menu, same call. |
| Does it create, change or delete a GxP record or its audit trail? (ALCOA+) | no | |
| Does it add or update third-party software (SOUP)? (IEC 62304) | no | Radix dropdown menu is already in (ADR-0010). |
| Does it change user-facing behavior, labeling or instructions for use? | yes | Theme picker moves into the user menu; CLAUDE.md updated. |

## Safety impact
None.
