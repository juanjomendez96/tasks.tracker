---
title: "Design: TT-052"
summary: "Status: G3 approved by the main session on the maintainer's behalf (delegation, 2026-11-07). No ADR: layout classes below one breakpoint and a sensor swap inside @dnd-kit/core; no new software item, component or stored data, and."
type: "spec"
status: "done"
tags: ["spec", "tt-052"]
aliases: ["TT-052"]
related: []
updated: 2026-11-07
---

# Design: TT-052

_Status: G3 approved by the main session on the maintainer's behalf (delegation, 2026-11-07). No ADR: layout
classes below one breakpoint and a sensor swap inside `@dnd-kit/core`; no new software item, component or
stored data, and easy to reverse._

## Breakpoint
- Phone = below 768px. CSS: Tailwind `max-md:` variants, so desktop classes stay as they are.
- Behaviour that needs different markup (not only styles) reads `usePhone()` (`lib/media.ts`, a
  `useSyncExternalStore` over `matchMedia("(max-width: 767px)")`). Phone-only controls are not rendered on
  desktop, so desktop tests and the accessibility tree do not see them. `Sidebar.tsx` keeps its own check
  (not restructured, TT-048).

## Board (`Board.tsx`, `Lane.tsx`, `TaskCard.tsx`)
- Sensors: `MouseSensor` `{ distance: 6 }` and `TouchSensor` `{ delay: 250, tolerance: 5 }` instead of one
  `PointerSensor`; cards drop `touch-none` (TouchSensor stops the scroll itself once a drag starts).
- Lanes box: `max-md:snap-x max-md:snap-mandatory max-md:px-3`; a lane `max-md:w-full max-md:snap-start`
  (collapsed lanes keep `w-11` and snap too).
- `ColumnSwitcher` (phone only): `nav aria-label="Columns"` with one button per column,
  `aria-current` on the current one, label "<name> <shown count>". A click scrolls the lane with
  `scrollIntoView({ inline: "start" })`; the current column is the lane whose left edge is nearest the
  box's scroll position (a `scroll` listener).
- Move to (phone only): under each card's body, a native `<select aria-label="Move <title> to column">`
  listing the board's columns; `onChange` calls the board's `move.mutate({ id, column_id })` (bottom of
  the column, like My work). Its pointer, touch and click events stop propagation so neither the drag
  nor the dialog starts. The Board passes the columns and a `onMove` through `BoardContext`.
- Column options button: `[@media(hover:none)]:opacity-100`.

## Filters (`FilterBar.tsx`)
- On a phone `FilterBar` renders a `Filters` button (`Filters · n` when filters are active) that opens a
  `Dialog` titled "Filters" containing the same controls (the controls are extracted into
  `FilterControls`, used inline on desktop and in the sheet on phones). Board and My work both get it.

## Dialogs (`dialog.tsx`, `TaskLayout.tsx`)
- `xl` on a phone: `max-md:inset-0 max-md:h-dvh max-md:w-screen max-md:max-w-none max-md:translate-0
  max-md:rounded-none max-md:border-0` (the desktop sizes stay; `100vh` → `100dvh` for the desktop sizes
  as well, which is the same on desktop). Other sizes `max-h-[88dvh]`.
- `TaskBar`: `max-md:flex-wrap max-md:px-4`, the breadcrumb `max-md:basis-full`, so the actions get a row.
- `TaskColumns` already stacks below 768px (`max-md:grid-cols-1`); unchanged.

## Header (`ProjectLayout.tsx`)
- Header `max-md:px-3 max-md:pt-3 max-md:flex-nowrap`-free wrap; title `max-md:w-full max-md:truncate
  max-md:text-lg`. Tab labels in a `max-md:sr-only` span (icons stay), tabs, the board trigger and the
  settings link `max-md:min-h-11 max-md:min-w-11 max-md:justify-center`; the board name `max-md:max-w-28`.

## Other pages
- Analytics: tab row `overflow-x-auto`; tables in Flow, Blockers and Dates wrapped in `overflow-x-auto`.
- Ideas: each row `max-md:flex-col`, actions `max-md:self-end`.
- Roadmap: `Timeline` uses `rail = usePhone() ? RAIL_PHONE (128) : RAIL` everywhere it used `RAIL`.

## Global (`index.html`, `theme.css`)
- `viewport-fit=cover`; `#root` padding `env(safe-area-inset-*)` with `box-sizing: border-box`.
- `@media (max-width: 767px) { input, select, textarea { font-size: max(16px, 1em) } }` (unlayered, so it
  wins over the Tailwind text utilities on phones only).

## Tests
- `e2e/playwright.config.ts`: project `phone` = `devices["iPhone 13"]` in Chromium, `testMatch:
  "**/phone/**"`; `chromium` and `alone` get `testIgnore` for that folder.
- `e2e/tests/phone/board.spec.ts`: header, filters sheet, switcher, swipe, Move to, dialog edit and
  comment (evidence for each).
- `e2e/tests/phone/flows.spec.ts`: sign in with a code, add a task, add an idea, input sizes, column
  options without hover.
- `e2e/tests/phone/pages.spec.ts`: every main route has no sideways frame scroll; ideas rows; roadmap rail
  (evidence per page).
- `e2e/tests/desktop-layout.spec.ts`: the phone controls are absent at 1440px.

## Rejected alternatives
- A list view for the board on phones: loses the column model; the switcher keeps one mental model.
- `PointerSensor` with a delay: needs `touch-action: none` on cards, which blocks scrolling over them.
- Hiding the phone controls with CSS only: they would still be in the DOM and match desktop locators.
- A bottom navigation bar: a new navigation model and it collides with TT-048's sidebar work.
- Moving cards with a menu of the dialog only: one more tap per move; the card picker is one gesture.
