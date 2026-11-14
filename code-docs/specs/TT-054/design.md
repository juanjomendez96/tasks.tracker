---
title: "Design: TT-054"
summary: "Status: G3 approved by the main session on the maintainer's behalf (delegation, 2026-11-07). No ADR: markup below one breakpoint inside an existing component; no new software item or stored data; easy to reverse."
type: "spec"
status: "done"
tags: ["spec", "tt-054"]
aliases: ["TT-054"]
related: []
updated: 2026-11-07
---

# Design: TT-054

_Status: G3 approved by the main session on the maintainer's behalf (delegation, 2026-11-07). No ADR: markup
below one breakpoint inside an existing component; no new software item or stored data; easy to reverse._

## Frame (`App.tsx`)
- `Workspace`: `flex h-full max-md:flex-col`, `main` adds `max-md:min-h-0`, so on a phone the top bar is a row
  above `main` and `main` takes the full width.

## Sidebar (`Sidebar.tsx`)
- `usePhone()` (`lib/hooks.ts`) picks the markup. Desktop: unchanged (rail or open sidebar, peek, stored choice).
- Phone: a `header aria-label="Top bar"` (52px, `border-b`), holding
  - a menu button (`aria-label="Open menu"`, `aria-expanded`, 44×44px),
  - the "Jump to…" button (fills the middle, 44px tall, opens the existing `CommandPalette`),
  - the account menu (`UserMenu` with `placement="top-bar"`: initials, 44×44px, the menu opens below and ends at
    the right edge).
- The menu button opens the same `aside` in its open layout, `fixed` over the page with the existing backdrop,
  padded by the safe-area insets; its toggle reads "Close menu". The existing `useCollapsed` already starts
  collapsed on phones and closes after navigating; the backdrop closes it. The aside on a phone leaves out
  Jump to… and the account menu (they are in the top bar), so nothing is doubled.
- `CommandPalette` and `NewProjectDialog` move out of the aside, so they work while it is closed.

## UserMenu (`UserMenu.tsx`)
- A `placement` prop: `"sidebar"` (default, as today) or `"top-bar"` (no `mt-auto`, `h-11 w-11`, content
  `side="bottom" align="end"`).

## Tests
- `e2e/tests/phone/nav.spec.ts`: top bar, no rail, full-width `main`, 44px targets; menu opens, navigates and
  closes; backdrop closes; Jump to… opens the search; account menu opens. Evidence `phone-top-bar`,
  `phone-menu-open`, `phone-account-menu`.
- `e2e/tests/phone/pages.spec.ts` unchanged (no sideways scroll).
- `e2e/tests/desktop-layout.spec.ts`: no top bar, the sidebar is there.
- `e2e/tests/sidebar.spec.ts`: the old 390px check (the rail on a phone) is removed; it is now the phone test.

## Rejected alternatives
- Hiding the rail with CSS only: the rail's controls would stay in the DOM and the accessibility tree.
- A bottom tab bar: a new navigation model; out of scope.
- Keeping Jump to… and the account menu inside the opened sidebar too: two controls with the same name.
