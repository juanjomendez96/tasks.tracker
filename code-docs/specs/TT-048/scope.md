---
title: "Scope: TT-048 User menu: move Users and Security events into it, group it sensibly, and stop the re-login prompt"
summary: "Change type: bug fix plus a UI rearrangement, released as fix: (patch). Ticket: TT-048. Status: G1 approved by the main session on the maintainer's behalf (delegation, 2026-11-07); see log.md."
type: "spec"
status: "done"
tags: ["spec", "tt-048"]
aliases: ["TT-048"]
related: []
updated: 2026-11-07
---

# Scope: TT-048 User menu: move Users and Security events into it, group it sensibly, and stop the re-login prompt

_Change type: bug fix plus a UI rearrangement, released as `fix:` (patch). Ticket: TT-048.
Status: G1 approved by the main session on the maintainer's behalf (delegation, 2026-11-07); see log.md._

## Goal
The account menu at the bottom left holds the account and administration pages in clear groups, the
sidebar keeps only daily work, and the app stops asking to sign in again while the session is valid.

## Problem report (the re-login bug)
- **Observed:** the maintainer is shown the app's own sign-in page again, apparently when opening the
  account menu or following its items, although they signed in a short while before.
- **Expected:** while a session is valid, nothing in the app ends it.
- **Root cause (found, reproduced):** the session cookie is named `tt_session` on every stack. Browsers
  scope cookies to the host, never to the port, so every Tasks Tracker stack on `localhost` (the main
  dev UI on 5173, the production build on 8080, each agent worktree's stack on 617x) reads and writes
  the same cookie. Signing in to any one of them replaces the cookie of all the others; the next request
  of an open tab on another stack is refused (401), and `main.tsx` turns that into the sign-in page.
  The tab shows nothing until it makes a request, so the sign-in page appears on the next click that
  loads data: typically following an item of the account menu (Security loads tokens; Users and
  Security events load their lists). The same happens with the pending sign-in cookie `tt_pending`.
- **How to reproduce:** sign in at `http://localhost:5173`, then sign in to another stack at
  `http://localhost:6177` in the same browser; back on 5173, open the account menu and choose Security:
  a few seconds later the sign-in page shows. `e2e/tests/user-menu.spec.ts` does the same by setting
  the cookie the other stack sets.
- **Ruled out** (a Playwright run that opens the menu, follows each item, picks a theme, goes back and
  reloads: no 401 at all): the menu itself (it makes no request), `useTheme`'s preferences request and
  the CSRF check on `PATCH /api/me/preferences`, the Security page's requests, the browser password
  form (a password manager never submits it), cookie path and SameSite (`/`, `Lax`, same origin).
  A LAN address is its own host, so it does not collide with `localhost`; it collides only with other
  stacks on that same LAN address.

## Decisions (the ticket's proposal is taken as decided)
| # | Question | Decision |
|---|---|---|
| D1 | Menu structure | Header (initials, username, display name, role); **Account**: "Password and sign-in"; **Administration** (only with an item): Users (application admins), Security events (admins and auditors); **Appearance**: a "Theme: <name>" submenu with the 8 themes and the 3-way mode inline; **Sign out** last after a separator. |
| D2 | Name of the Security page | "Password and sign-in" in the menu and as the page's heading (it clashed with Security events). The URL `/settings/security` stays. |
| D3 | Active page | The menu item of the open page has `aria-current="page"` and the active look; the trigger has `aria-current="page"`, the sidebar's active look and the page in its tooltip. |
| D4 | Cookie names | Per stack: `tt_session_<tag>` and `tt_pending_<tag>`, `<tag>` the first 8 hex characters of HMAC-SHA256 of `TRACKER_SECRET_KEY` over a fixed label. Each `make up` generates its own key, so each stack has its own cookies; the dev UI and production build of one stack share theirs. |
| D5 | Upgrade | The new name signs everybody out once after the upgrade (the old `tt_session` cookie is ignored and expires within 12 h). Accepted. |
| D6 | ⌘K | Unchanged: Users and Security events stay pages for the same roles (TT-046 tests). |

## In scope
- `Sidebar.tsx` (Workspace without Users and Security events), `UserMenu.tsx` (groups, submenu, active page),
  a `DropdownMenuSub` wrapper in `components/ui/dropdown-menu.tsx`, the Security page heading.
- `backend/app/auth.py` cookie names; tests that name the cookie.
- Playwright tests (roles, navigation, theme submenu, keyboard in the rail, no re-login) with evidence.
- Docs: CLAUDE.md, README, docs/architecture.md.

## Out of scope
A sliding session (the 12-hour session stays fixed), a step-up re-authentication, a "remember me",
not retrying a refused request (TanStack retries a 401 three times before the sign-in shows; noted as
an idea), moving My work or Claude sessions, a settings page for the account, renaming the
`/settings/security` URL, warning about another stack's sign-in, keyboard shortcuts for the menu.

## Affected software items
| Item | Safety class | How it is affected |
|---|---|---|
| Backend API (`app/auth.py`, `api/auth.py`) | A | Cookie names per stack. |
| Frontend (`features/projects/Sidebar.tsx`, `UserMenu.tsx`, `components/ui/dropdown-menu.tsx`, `features/auth/SecuritySettings.tsx`) | A | Navigation moved and grouped. |

## Regulatory impact screen
| Question | Answer | Notes |
|---|---|---|
| Can this change affect patient safety or a clinical output? (ISO 14971) | no | Not a medical device. |
| Does it change how personal or health data is collected, stored, shared or deleted? (GDPR) | no | |
| Does it touch authentication, authorization, secrets, network exposure or logging? (ISO 27001) | yes | Session cookie name derived from the secret key (one-way, truncated); flags unchanged. Admin links move; the server still decides access. |
| Does it create, change or delete a GxP record or its audit trail? (ALCOA+) | no | |
| Does it add or update third-party software (SOUP)? (IEC 62304) | no | `DropdownMenuSub` is part of the Radix package already used. |
| Does it change user-facing behavior, labeling or instructions for use? | yes | Menu and sidebar; docs updated. |

## Safety impact
None (class A).
