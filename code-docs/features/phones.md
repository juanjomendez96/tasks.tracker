---
title: "On a phone"
summary: "Below 768px the app has a top bar instead of the rail, one lane per screen with a column switcher, a move picker on each card and full-screen dialogs."
type: "feature"
tags: ["feature", "phone", "responsive"]
aliases: ["TT-052", "TT-054", "mobile"]
related: ["[[features/projects-and-boards]]", "[[features/home]]", "[[ui-board]]", "[[ui-projects]]"]
source: ["frontend/src/lib/hooks.ts", "frontend/src/features/board/ColumnSwitcher.tsx", "frontend/src/features/projects/Sidebar.tsx", "frontend/src/theme.css"]
updated: 2026-11-14
---

# On a phone

## What it does

![The board on a phone](../assets/phone-board.png)

Below 768px wide the app has a phone layout; a desktop looks as before.

- **Navigation**: a slim bar at the top instead of the sidebar, so pages use the whole width. The menu
  button opens the sidebar over the page (it closes again after you pick a page or tap outside it), then
  **Jump to…** and the button with your initials for the account menu.

- **Board**: one column at a time. Swipe sideways or tap a column in the row above the lanes (it shows
  each column's number of tasks). A swipe never moves a card: to drag one, hold it for a moment first.
  Or move it with the column picker under each card, or the Status picker in the task.
- **Filters**: behind the **Filters** button (it shows how many are on); the link keeps them, as on a
  desktop. Home's My tasks has the same button, and Home's tiles scroll sideways inside their row.
- **Tasks and ideas** open full screen; the properties come after the comments.
- **Project header**: the name on one line, then icon tabs (Ideas, Canvas, Roadmap, Analytics).
- **Roadmap**: a narrower task list, and the timeline pans inside its box. Tables and tab rows scroll
  inside their own box, never the page.
- Fields use 16px text, so the phone does not zoom in when you type, and the app keeps clear of the notch
  and the home indicator.

Everything visual is a CSS variable in [`frontend/src/theme.css`](../../frontend/src/theme.css) (colours, radius,
fonts, card density, lane width). The logo is [`frontend/public/favicon.svg`](../../frontend/public/favicon.svg) (the
browser tab icon; `python3 scripts/make_favicon.py` remakes `favicon.ico` and `apple-touch-icon.png` from it
with `rsvg-convert`), drawn in the theme's accent inside the app (`AppLogo`). The UI components in [`frontend/src/components/ui`](../../frontend/src/components/ui)
are plain code you own.

## How it works

- **Breakpoint.** Below 768px. Styling uses `max-md:` variants only, so the desktop stays as it is (`e2e/tests/desktop-layout.spec.ts` guards it); markup that differs reads `usePhone()` (`lib/hooks.ts`) and is not rendered on a desktop at all.
- **Navigation.** No rail: a top bar (`header "Top bar"`: Open menu, Jump to..., account menu, 44px each) sits above `main`; the menu shows the sidebar over the page and closes on navigation.
- **Board.** One lane across the width with snap scrolling and a `ColumnSwitcher`; each card has a `Move "title" to column` select (the same move API); `xl` dialogs are full screen (`100dvh`).
- **Touch.** Drags use `MouseSensor` (6px) and `TouchSensor` (hold 250ms); cards are not `touch-none`, so a swipe scrolls. Fields are 16px so iOS does not zoom; `#root` pads `env(safe-area-inset-*)`.
- **Rule.** Tables and tab rows scroll inside their own box, never a page frame. Controls that appear on hover also need `[@media(hover:none)]:opacity-100`.

## Source and tests

Source:

- [`frontend/src/lib/hooks.ts`](../../frontend/src/lib/hooks.ts)
- [`frontend/src/features/board/ColumnSwitcher.tsx`](../../frontend/src/features/board/ColumnSwitcher.tsx)
- [`frontend/src/features/projects/Sidebar.tsx`](../../frontend/src/features/projects/Sidebar.tsx)
- [`frontend/src/theme.css`](../../frontend/src/theme.css)

Module pages: [ui board](../modules/ui-board.md), [ui projects](../modules/ui-projects.md).

Interfaces:

- [REST API reference](../api/rest.md)

Tests:

- [`e2e/tests/desktop-layout.spec.ts`](../../e2e/tests/desktop-layout.spec.ts)
- [`e2e/tests/phone/nav.spec.ts`](../../e2e/tests/phone/nav.spec.ts)
- [`e2e/tests/phone/pages.spec.ts`](../../e2e/tests/phone/pages.spec.ts)
- [`e2e/tests/phone/board.spec.ts`](../../e2e/tests/phone/board.spec.ts)
- [`e2e/tests/phone/flows.spec.ts`](../../e2e/tests/phone/flows.spec.ts)

See also: [projects-and-boards](projects-and-boards.md), [home](home.md).
