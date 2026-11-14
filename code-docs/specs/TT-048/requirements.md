---
title: "Requirements: TT-048"
summary: "Requirements of TT-048: Each stack has its own session cookies; Following the account menu never signs a person out; Administration lives in the account menu, by role and 3 more."
type: "spec"
status: "done"
tags: ["spec", "tt-048"]
aliases: ["TT-048"]
related: []
updated: 2026-11-07
---

# Requirements: TT-048

_EARS wording. Status: G2 approved by the main session on the maintainer's behalf (delegation, 2026-11-07). Total: 6 requirements._

### REQ-TT-048-01: Each stack has its own session cookies
- **Statement:** The system shall name its session and pending sign-in cookies `tt_session_<tag>` and `tt_pending_<tag>`, where `<tag>` is the first 8 hex characters of an HMAC-SHA256 of `TRACKER_SECRET_KEY`, so that stacks with different keys on one host never read or replace each other's cookies.
- **Type:** functional, security
- **Source:** ticket "Re-login prompt"; scope root cause, D4
- **Acceptance criteria:**
  - Two different keys give two different names; one key always gives the same name; the name does not contain the key.
  - Sign-in sets the per-stack names with the same flags as before (HttpOnly, SameSite=Lax, Path, Secure over HTTPS); a cookie named `tt_session` is ignored.

### REQ-TT-048-02: Following the account menu never signs a person out
- **Statement:** WHILE a person's session is valid, the system shall keep them signed in when they open the account menu, follow any of its items, go back and reload, even when another stack on the same host has set its own session cookie.
- **Type:** functional
- **Source:** ticket "No re-login"
- **Acceptance criteria:**
  - A browser test opens the menu, follows each item, goes back and reloads, and never sees the sign-in page.
  - With a `tt_session` cookie and another stack's `tt_session_<tag>` cookie set for the same host, the same steps never see the sign-in page.

### REQ-TT-048-03: Administration lives in the account menu, by role
- **Statement:** The system shall show Users and Security events only in the account menu's Administration group (Users to application admins, Security events to application admins and auditors) and never in the sidebar, and shall show no Administration heading to anyone else.
- **Type:** functional
- **Source:** ticket "Admin pages in the wrong place"; scope D1
- **Acceptance criteria:**
  - Admin: Users and Security events; auditor: Security events; user: no Administration heading and neither item.
  - For every role the sidebar's Workspace holds My work, Personal, All ideas and Claude sessions only.
  - Each item opens its page; ⌘K still lists the same pages for the same roles.

### REQ-TT-048-04: The menu is grouped
- **Statement:** The account menu shall show, in order, a header with the initials, username, display name and role; an Account group with "Password and sign-in"; the Administration group when it has items; an Appearance group with a "Theme: <current theme>" submenu holding the 8 themes and the Light/Dark/System mode inline; and Sign out last, after a separator.
- **Type:** functional, usability
- **Source:** ticket "The menu reads as one long list"; scope D1, D2
- **Acceptance criteria:**
  - The groups are labelled Account, Administration, Appearance; "Password and sign-in" opens the page headed "Password and sign-in".
  - Picking a theme in the submenu applies and saves it, and the submenu's trigger names it.

### REQ-TT-048-05: The menu works by keyboard and in the collapsed rail
- **Statement:** WHILE the sidebar is collapsed, the account menu shall open to the right of the rail, and every item, the theme submenu included, shall be reachable and usable with the keyboard alone; peeking stays paused while the menu is open.
- **Type:** functional, accessibility
- **Source:** ticket "Keyboard"
- **Acceptance criteria:**
  - Enter opens the menu; arrows move; ArrowRight opens the theme submenu; Enter picks a theme; Escape closes the submenu, then the menu, back on the trigger.

### REQ-TT-048-06: The open account page shows on the menu
- **Statement:** WHILE the open page is Password and sign-in, Users or Security events, the account menu shall mark that item as the current page, and the menu's trigger shall show that one of its pages is open.
- **Type:** functional, usability
- **Source:** ticket "The active page shows"; scope D3
- **Acceptance criteria:**
  - The item has `aria-current="page"`; the trigger has `aria-current="page"` and names the page in its tooltip; on a board neither does.
