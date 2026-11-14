---
title: "Scope: TT-052 Make the web app usable on a phone"
summary: "Change type: new behaviour (layout), released as fix: (patch) per the maintainer's standing rule. Ticket: TT-052. Status: G1 approved by the main session on the maintainer's behalf (delegation, 2026-11-07); see log.md."
type: "spec"
status: "done"
tags: ["spec", "tt-052"]
aliases: ["TT-052"]
related: []
updated: 2026-11-07
---

# Scope: TT-052 Make the web app usable on a phone

_Change type: new behaviour (layout), released as `fix:` (patch) per the maintainer's standing rule. Ticket: TT-052.
Status: G1 approved by the main session on the maintainer's behalf (delegation, 2026-11-07); see log.md._

## Goal
Every daily flow works one-handed on a phone of about 360–430px with no sideways page scroll: sign in
(TOTP), pick a project and board, read and move cards, open and edit a task, comment, add a task and
capture an idea. Read-heavy pages (roadmap, analytics, settings) stay readable. Desktop looks and behaves
exactly as before.

## Audit (before the change, iPhone 13 viewport 390×664 in Chromium, `tests/phone/` screenshots)
| # | Where | What breaks |
|---|---|---|
| A1 | Project header | The project name takes two lines at 24px; the nav wraps into three rows; tabs are about 32px tall (below 44px). |
| A2 | Board | View tabs and the filter bar take five rows (about 40% of the screen) before the first card. |
| A3 | Board | Lanes are 280px wide with no snap: one and a bit columns show, there is no column switcher and no column count at a glance. |
| A4 | Board | Cards are `touch-action: none` and the drag sensor starts after 6px: a swipe that starts on a card drags it instead of scrolling. |
| A5 | Board | The only way to move a card without dragging is to open it; the column options button only shows on hover. |
| A6 | Task and idea dialogs | A centred box sized with `100vh` and margins, not full screen; `100vh` is taller than the visible area on a phone browser. |
| A7 | Idea dialog | The top bar does not fit: the "Ideas" breadcrumb is drawn over "Discard". |
| A8 | Ideas list | The Discard / Make tasks buttons squeeze each idea's title into a narrow column. |
| A9 | Analytics | The tab row (Overview … Reports) runs past the screen and scrolls the whole page sideways; the Flow, Blockers and Dates tables are not in a scrolling box of their own. |
| A10 | Roadmap | The 232px task rail leaves a sliver of timeline. |
| A11 | My work | The same filter bar as the board takes four rows. |
| A12 | Global | Inputs are 12–14px (iOS zooms in on focus); no `viewport-fit=cover` / safe-area insets. |
| A13 | Fine already | Users and People tables and Settings tabs scroll inside their own box; Security events, Sessions, Security settings and the sign-in page fit; the sidebar is collapsed on phones and opens over the page; a canvas note shows its toolbar when tapped (it is selected on pointer down). |

## Decisions (delegated to the main session, which chose these defaults)
| # | Question | Decision |
|---|---|---|
| D1 | Phone width | Below 768px (`max-width: 767px`, Tailwind `max-md:`), the same breakpoint the sidebar already uses. |
| D2 | Board on phones | One column across the width with horizontal snap scrolling, plus a column switcher (name and count per column). |
| D3 | Touch drag | dnd-kit `MouseSensor` (6px, as today) plus `TouchSensor` (hold 250ms, 5px tolerance); cards no longer `touch-action: none`. |
| D4 | Non-drag move | A native "Move to column" select on each card on phones (like My work's column picker), plus the dialog's existing Column picker. |
| D5 | Dialogs | Task and idea dialogs full screen on phones (`100dvh`); the rail already stacks under the main column below 768px; the top bar wraps into two rows. Small dialogs keep their size with `dvh`. |
| D6 | Header | Project name on one line (truncated, 18px); nav tabs become icon buttons of at least 44px with their names kept for assistive technology. |
| D7 | Filters | The board's and My work's filters move behind a "Filters" button (with the active count) that opens a sheet; the URL keeps the filters as today. |
| D8 | Tables and tabs | Scroll inside their own container, never the page. |
| D9 | Roadmap | Keep the timeline; on phones the rail is 128px and the timeline pans inside its own box (no list view). |
| D10 | Analytics | Tiles stay two per row below 768px (already), charts one per row (already), tab row scrolls in its own box. |
| D11 | Global | `viewport-fit=cover` and safe-area padding on the app frame; inputs, selects and text areas at least 16px on phones; hover-only controls (column options) visible on touch screens. |
| D12 | Phone tests | A `phone` Playwright project (iPhone 13 viewport, touch, Chromium) runs only `tests/phone/`, once per run; the desktop projects ignore that folder. |
| D13 | Sidebar | Not restructured (TT-048 changes `Sidebar.tsx` and `UserMenu.tsx`); its existing phone mode stays. |

## In scope
- Playwright `phone` project and `e2e/tests/phone/` (core flows, page frames, evidence).
- Board (lanes, switcher, touch sensors, Move to), dialogs, header, filters sheet, Ideas rows, Analytics
  tab row and tables, Roadmap rail width, global CSS (safe areas, input size, `dvh`).
- Docs: CLAUDE.md, README.

## Out of scope
A bottom navigation bar or a phone-only sidebar, a roadmap list view, swipe gestures between boards,
PWA install, offline mode, push notifications, native apps, pull-to-refresh, per-theme phone
screenshots (layout does not change per preset; contrast is already checked by `test_theme_contrast.py`),
`visualViewport` handling for the on-screen keyboard (browsers scroll the focused field into view; to be
checked on a real phone), a phone layout for the canvas toolbar.

## Affected software items
| Item | Safety class | How it is affected |
|---|---|---|
| Frontend (board, dialogs, header, filters, ideas, analytics, roadmap, theme.css, index.html) | A | Phone layout below 768px; desktop unchanged. |
| e2e (Playwright config, `tests/phone/`) | A | New phone project. |

## Regulatory impact screen
| Question | Answer | Notes |
|---|---|---|
| Can this change affect patient safety or a clinical output? (ISO 14971) | no | Not a medical device. |
| Does it change how personal or health data is collected, stored, shared or deleted? (GDPR) | no | Layout only. |
| Does it touch authentication, authorization, secrets, network exposure or logging? (ISO 27001) | no | The sign-in page is only checked at phone width; no API change. |
| Does it create, change or delete a GxP record or its audit trail? (ALCOA+) | no | A move from the phone picker is the same `move` API call and history row. |
| Does it add or update third-party software (SOUP)? (IEC 62304) | no | `TouchSensor`/`MouseSensor` are part of `@dnd-kit/core`, already a dependency. |
| Does it change user-facing behavior, labeling or instructions for use? | yes | Phone layout; README and CLAUDE.md updated. |

## Safety impact
None (class A).
