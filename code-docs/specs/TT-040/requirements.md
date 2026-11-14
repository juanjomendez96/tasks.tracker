---
title: "Requirements: TT-040"
summary: "Requirements of TT-040: One user button opens the account menu; Picking a theme applies it; Light, Dark and System mode and 6 more."
type: "spec"
status: "done"
tags: ["spec", "tt-040"]
aliases: ["TT-040"]
related: []
updated: 2026-11-07
---

# Requirements: TT-040

_EARS wording. Status: approved at G2+G3 (see log.md). Total: 9 requirements._

### REQ-TT-040-01: One user button opens the account menu
- **Statement:** WHILE someone is signed in, the sidebar footer shall show one button named "Account and theme: <username>" (initials and username in the open sidebar, initials only in the collapsed rail) that opens a menu with "Signed in as <username>" and the application role, a Theme group, a Mode group, a Security link and Sign out; the separate theme row shall not be shown.
- **Type:** functional (usability)
- **Source:** ticket, Proposal "User menu"
- **Acceptance criteria:**
  - The menu shows the username, the role, 8 theme radio items, 3 mode radio items, "Security" and "Sign out".
  - There is no "Colour theme" select and no separate "Dark mode" / "Light mode" button.

### REQ-TT-040-02: Picking a theme applies it
- **Statement:** WHEN the person picks a theme in the menu, the application shall set `html[data-preset]` to that preset at once and mark that item as checked.
- **Type:** functional
- **Source:** ticket, Proposal "More themes"
- **Acceptance criteria:** for each of the 8 presets, `data-preset` equals its id and its radio item has `aria-checked="true"`.

### REQ-TT-040-03: Light, Dark and System mode
- **Statement:** WHEN the person picks Light or Dark, the application shall remove or add the `dark` class on `html`; WHILE the mode is System, which is the default, the application shall follow `prefers-color-scheme`, including when it changes while the page is open.
- **Type:** functional
- **Source:** ticket, Proposal "Mode"; scope D2
- **Acceptance criteria:**
  - A new account starts in System; with the browser in light it has no `dark` class, and switching the emulated scheme to dark adds it without a reload.
  - Light and Dark set the class whatever the emulated scheme is.

### REQ-TT-040-04: Every preset is complete and readable
- **Statement:** The theme stylesheet shall define every preset's full colour token set for light and for dark, and in every preset and mode the ink colour shall have a contrast ratio of at least 4.5:1 against the page, surface and second surface colours, and at least 7:1 for High contrast.
- **Type:** functional (accessibility)
- **Source:** ticket, Proposal "More themes" and "Contrast check"; CLAUDE.md "Colours"
- **Acceptance criteria:** a unit test parses `theme.css` and checks every preset × mode; the preset ids in `theme.css`, the frontend list and the backend list are the same.

### REQ-TT-040-05: The choice is saved on the account
- **Statement:** WHEN a signed-in person reads or changes their preferences, the application shall return their own theme and mode (`studio` and `system` when nothing is saved) and store a change on their account, changing only the keys sent.
- **Type:** functional
- **Source:** maintainer's decision D1
- **Acceptance criteria:**
  - `GET /api/me/preferences` gives `{"theme": "studio", "mode": "system"}` for a new account.
  - `PATCH` with `{"theme": "forest"}` then `{"mode": "dark"}` leaves both saved; another account still reads the defaults.

### REQ-TT-040-06: Only known themes and modes are accepted
- **Statement:** IF a preferences change names an unknown theme, an unknown mode or any other key, THEN the application shall refuse it with 422 and keep what was saved.
- **Type:** functional (data integrity)
- **Source:** maintainer's decision D1 ("validated against the known presets and modes")
- **Acceptance criteria:** `{"theme": "neon"}`, `{"mode": "dim"}` and `{"font": "x"}` give 422 and the saved values stay.

### REQ-TT-040-07: Preferences need a sign-in
- **Statement:** IF a request for preferences carries no valid session or token, THEN the application shall refuse it with 401.
- **Type:** security
- **Source:** CLAUDE.md "Every `/api` route depends on `Depends(current_principal)`"
- **Acceptance criteria:** both routes give 401 without a session; the routes are in the login check and the MCP coverage map.

### REQ-TT-040-08: The choice survives a reload and paints early
- **Statement:** WHEN the page loads, the application shall apply the theme and mode cached in this browser before the account answers (also on the sign-in page), and WHEN the account's preferences arrive they shall replace the cached ones; every storage access shall be guarded.
- **Type:** functional
- **Source:** maintainer's decision D1; ticket "Guarded storage"
- **Acceptance criteria:**
  - After picking Forest and Dark, a reload shows Forest dark.
  - A fresh browser for the same account (empty storage) shows Forest dark once signed in.
  - The sign-in page uses the cached theme.

### REQ-TT-040-09: The menu works from the keyboard and in the collapsed rail
- **Statement:** WHILE the sidebar is collapsed or open, the user menu shall open from its trigger by pointer or keyboard, move between items with the arrow keys, pick with Enter, close with Escape returning focus to the trigger, and offer Sign out, which signs the person out.
- **Type:** functional (accessibility)
- **Source:** ticket, Proposal "Collapsed rail" and "Keyboard and screen readers"
- **Acceptance criteria:**
  - In the rail the trigger shows initials only and the menu opens beside it.
  - Focus the trigger, Enter opens, arrows reach a theme, Enter picks it; Escape closes and the trigger has focus.
  - Sign out from the menu shows the sign-in page.
