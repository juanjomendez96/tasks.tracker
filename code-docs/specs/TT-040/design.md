---
title: "Design: TT-040"
summary: "Status: approved at G2+G3 (Class A: one approval). No ADR (one JSONB column in the existing pattern of Project.settings; no new store, no SOUP)."
type: "spec"
status: "done"
tags: ["spec", "tt-040"]
aliases: ["TT-040"]
related: []
updated: 2026-11-07
---

# Design: TT-040

_Status: approved at G2+G3 (Class A: one approval). No ADR (one JSONB column in the existing pattern of
`Project.settings`; no new store, no SOUP)._

## Approach
- **Backend.**
  - `User.preferences`: JSONB, not null, default `{}` (migration `0017`, `server_default '{}'`).
  - `services/preferences.py`: `THEMES` (8 ids), `MODES` (`light`, `dark`, `system`), `DEFAULTS`;
    `get_preferences(db, principal)` returns `DEFAULTS | saved`; `update_preferences(db, principal,
    changes)` checks each value against `THEMES` / `MODES`, merges into the saved dict, commits and
    returns the result. No activity row, no SSE event, no security event (scope).
  - `schemas.PreferencesIn` (`theme`, `mode`, both optional, `extra="forbid"`) and `PreferencesOut`.
  - `api/me.py`: `GET` and `PATCH /me/preferences`, included in the protected router (so
    `current_principal` applies). Path has no user id: it is always the caller's account.
  - `test_mcp_coverage.py`: both routes excluded with reason "users stay out of MCP (TT-030)".
- **Frontend.**
  - `lib/theme.ts`: `THEMES` (id, label, swatch `[accent, surface, ink]` of the light mode), `MODES`,
    `Theme = { theme, mode }`, `cachedTheme()` (guarded `localStorage`, keys `preset` and `mode`, unknown
    values fall back to the default), `applyTheme(t)` (sets `data-preset`, toggles `dark` from the mode
    and `matchMedia("(prefers-color-scheme: dark)")`), `useTheme()` (state from the cache; the account
    value from `GET /api/me/preferences` replaces it once loaded; `set(change)` applies, caches and
    `PATCH`es; while mode is `system` a `matchMedia` change listener re-applies).
  - `main.tsx` calls `applyTheme(cachedTheme())` before the first render, so the sign-in page and the
    first paint use the cached choice.
  - `features/projects/UserMenu.tsx`: the trigger and the menu on `dropdown-menu.tsx` (adds
    `DropdownMenuLabel` there). `side="right"` in the rail, `side="top"` in the open sidebar. Sidebar
    renders `<UserMenu collapsed={collapsed} />` in place of the theme row and the user block, and drops
    `useTheme`, `PRESETS` and the Security nav link. All theme code leaves `Sidebar.tsx`.
  - `theme.css`: five new `:root[data-preset=…]` blocks and their `.dark` blocks with the 15 colour
    tokens (bg, surface, surface-2, ink, ink-soft, line, accent, accent-ink, claude, claude-soft, 5 note
    colours); High contrast and Mono also set `--ok` and the priority colours.
- **Tests.**
  - `backend/tests/test_preferences.py` (REQ-05, 06, 07) and the existing route checks.
  - `tests/test_theme_contrast.py` (stdlib): parses `theme.css`, the token set per preset × mode,
    WCAG contrast, and the same ids in `theme.css`, `lib/theme.ts` and `services/preferences.py`
    (REQ-04).
  - `e2e/tests/themes.spec.ts`, on its own account (`createPerson`, retired after), so no other test
    sees its theme: menu contents, each preset, each mode, System live, reload, fresh browser, rail,
    keyboard, sign out, evidence.
  - The tests that clicked the old "Sign out" button use the menu.

## Decisions
| Decision | Rationale | Rejected alternatives (one line each) | ADR |
|---|---|---|---|
| One JSONB `preferences` column on `users` | Smallest store; same pattern as `Project.settings`; two keys today. | Two text columns: a migration per future key. A separate table: more than two keys need. | |
| `GET`/`PATCH /api/me/preferences` | The caller's own account, no id to check or spoof. | `PATCH /api/users/{id}`: admin-only today and needs an own-account rule. Adding it to `/auth/me`: mixes the session check with a setting. | |
| Unknown keys and values are a 422 | Same rule as custom fields: typos must not vanish. | Ignore unknown keys: a typo looks saved. | |
| `localStorage` as a cache, account wins | First paint and sign-in page without waiting for the network. | No cache: a flash of the default theme on every load. | |
| Swatches hard-coded in `lib/theme.ts`, checked against `theme.css` by the unit test | The presets' variables only apply on `html`, so a swatch cannot read another preset's tokens. | Rescope the presets to any `[data-preset]` element: changes every selector and the `.dark` rule. | |
| No SSE on change | Other tabs pick it up on their next load (scope). | Publish an event per user: the stream filters by project. | |

## Software items and interfaces
| Item | Change | Interface / contract | Requirements |
|---|---|---|---|
| `backend/app/models.py`, `alembic/versions/0017_user_preferences.py` | `User.preferences` | JSONB `{theme?, mode?}` | REQ-TT-040-05 |
| `backend/app/services/preferences.py` | new | `get_preferences`, `update_preferences` | REQ-TT-040-05, 06 |
| `backend/app/api/me.py`, `schemas.py` | new routes | `GET`/`PATCH /api/me/preferences` | REQ-TT-040-05, 06, 07 |
| `frontend/src/lib/theme.ts`, `main.tsx` | new | `useTheme`, `applyTheme`, `cachedTheme` | REQ-TT-040-02, 03, 08 |
| `frontend/src/features/projects/UserMenu.tsx`, `Sidebar.tsx`, `components/ui/dropdown-menu.tsx` | new menu | | REQ-TT-040-01, 09 |
| `frontend/src/theme.css` | five presets | | REQ-TT-040-04 |

## SOUP changes
None.
