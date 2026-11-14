---
title: "Design: TT-048"
summary: "Status: G3 approved by the main session on the maintainer's behalf (delegation, 2026-11-07). No ADR: two cookie names and a menu rearrangement, easy to reverse; no new component or SOUP."
type: "spec"
status: "done"
tags: ["spec", "tt-048"]
aliases: ["TT-048"]
related: []
updated: 2026-11-07
---

# Design: TT-048

_Status: G3 approved by the main session on the maintainer's behalf (delegation, 2026-11-07). No ADR: two
cookie names and a menu rearrangement, easy to reverse; no new component or SOUP._

## Cookies (`backend/app/auth.py`)
```python
def _stack_tag() -> str:
    key = settings.tracker_secret_key.encode()
    return hmac.new(key, b"tasks-tracker-cookie-name", hashlib.sha256).hexdigest()[:8]

SESSION_COOKIE = f"tt_session_{_stack_tag()}"
PENDING_COOKIE = f"tt_pending_{_stack_tag()}"
```
- Computed once at import, as `settings` is. `api/auth.py` already uses the constants; tests use them too.
- Flags, paths and lifetimes do not change. The frontend never reads the cookie (HttpOnly).

## Sidebar (`Sidebar.tsx`)
- Workspace: My work, Personal, All ideas, Claude sessions. The `Users`/`ScrollText` imports go.

## Menu (`UserMenu.tsx`)
- `dropdown-menu.tsx` gains `DropdownMenuSub`, `DropdownMenuSubTrigger` (item look plus a chevron) and
  `DropdownMenuSubContent` (portal, same panel look) over Radix `Sub`, `SubTrigger`, `SubContent`.
- Content, in order: header (initials disc, username, display name when set, role); separator; label
  Account, item "Password and sign-in" (`KeyRound`); Administration label and items only when there is one
  (`Users` for admin, `ScrollText` Security events for admin and auditor); label Appearance, sub trigger
  "Theme: <label>" with the swatch, sub content = the existing radio group of 8 themes (stays open on
  select); the Mode radio group inline as today; separator; Sign out.
- Pages are `{ to, label, icon, roles }` in one list; `useLocation().pathname` gives the current one; its
  item gets `aria-current="page"` and the active look; the trigger gets `aria-current="page"`, the
  sidebar's active look (ring) and `title` "<username>: <page>".
- `SecuritySettings.tsx` heading becomes "Password and sign-in".

## Rejected alternatives
- Cookie name from the port of `TRACKER_PUBLIC_URL`: the URL may have no port, and two stacks could share it.
- A new `TRACKER_COOKIE_NAME` setting: one more thing to configure for every stack; the key already differs.
- Telling the person "another stack signed in": the browser gives no way to know.
- Keeping the 8 themes inline: the ticket wants a short menu.
- Admin pages in a separate "Admin" sidebar section: the ticket moves them out of the sidebar.
