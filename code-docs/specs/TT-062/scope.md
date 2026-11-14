---
title: "Scope: TT-062 App icon: a task-tracker logo for the favicon and the sidebar"
summary: "Change type: UI, released as fix: (patch). Ticket: TT-062 (created by the maintainer). Status: G1 approved by the main session on the maintainer's behalf (delegation, 2026-11-07); see log.md."
type: "spec"
status: "done"
tags: ["spec", "tt-062"]
aliases: ["TT-062"]
related: []
updated: 2026-11-07
---

# Scope: TT-062 App icon: a task-tracker logo for the favicon and the sidebar

_Change type: UI, released as `fix:` (patch). Ticket: TT-062 (created by the maintainer). Status: G1 approved by
the main session on the maintainer's behalf (delegation, 2026-11-07); see log.md._

## Goal
One original logo that reads as "a tracker of tasks": the browser tab's favicon, the sidebar (open and rail),
and the sign-in and change-password cards.

## Problem report
- **Observed:** no favicon (`index.html` declares none, `frontend/public/` does not exist); the sidebar shows a
  generic Lucide `SquareKanban` glyph.
- **Expected:** a recognisable icon in the tab and the same logo in the app.

## Decisions
| # | Question | Decision |
|---|---|---|
| D1 | Design | A rounded square with a column of three task cards (fading down) and a bold tick: original, no text, shapes at least 2.5 px at 16 px. |
| D2 | Favicon colours | Fixed: coral `#e5533f` square, white marks; reads on light and dark tabs. |
| D3 | In-app colours | `AppLogo` (`components/ui/app-logo.tsx`) draws the same shapes in `var(--accent)` and `var(--accent-ink)`, so it follows all 8 themes and both modes, and a project's accent. |
| D4 | Copies | `favicon.ico` (16/32/48 PNG entries) and `apple-touch-icon.png` (180) are made from `favicon.svg` by `scripts/make_favicon.py` (`rsvg-convert` from librsvg on the host, plus a stdlib ICO packer). |
| D5 | Dev server | The web container mounts `frontend/public` as it mounts `src`, so the dev stack serves the icons without a rebuild. `index.html` is not mounted: a single-file bind mount breaks when git replaces the file (a rebase left Vite with no `/app/index.html`, see log.md); `make up` rebuilds the image, which copies it. The prod image already copies the Vite build (`public/` included) into nginx. |
| D6 | Phone top bar | It has no logo spot today (menu, search, user); none is added, so TT-059's bell edits there do not clash. |

## In scope
`favicon.svg`, the two copies, the script, the three links in `index.html`, `AppLogo` in `Sidebar.tsx`,
`SignIn.tsx` and `ChangePassword.tsx`, the compose mounts, tests, CLAUDE.md.

## Out of scope
A web manifest, PWA icons, a dark-mode favicon variant, a wordmark, a logo in the phone top bar, changing the
default accent.

## Affected software items
`frontend/public/*`, `frontend/index.html`, `frontend/src/components/ui/app-logo.tsx`, `Sidebar.tsx`,
`SignIn.tsx`, `ChangePassword.tsx`, `docker-compose.yml`, `scripts/make_favicon.py`.

## Regulatory impact screen
Class A. No new runtime component (librsvg is a host tool used only to regenerate the copies).
