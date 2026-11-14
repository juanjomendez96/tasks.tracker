---
title: "Design: TT-031"
summary: "Status: G2+G3 approved (relayed, 2026-11-04). Follows decisions D1 to D6 as decided in scope.md (all as proposed); ADR-0010 stays Proposed."
type: "spec"
status: "done"
tags: ["spec", "tt-031"]
aliases: ["TT-031"]
related: []
updated: 2026-11-04
---

# Design: TT-031

_Status: G2+G3 approved (relayed, 2026-11-04). Follows decisions D1 to D6 as decided in scope.md (all as proposed); ADR-0010 stays Proposed._

## Approach
- **Dependency (D4):** `@radix-ui/react-dropdown-menu` pinned exactly at `2.2.1` in `frontend/package.json`.
  `frontend/src/components/ui/dropdown-menu.tsx` is a thin shadcn-style wrapper (no logic): `DropdownMenu`
  (Root), `DropdownMenuTrigger`, `DropdownMenuContent` (Portal + Content, `align="start"`, `sideOffset={4}`,
  card tokens from `theme.css`, `animate-pop-in` / `animate-pop-out` on `data-state`, which the reduced-motion block turns off), `DropdownMenuRadioGroup`, `DropdownMenuRadioItem`
  (with a `Check` indicator), `DropdownMenuItem`, `DropdownMenuSeparator`. Only the parts this change uses.
- **`BoardMenu`** in `features/projects/ProjectLayout.tsx` (it is small and used only there), props
  `{ slug, boards, current, canCreate, onNew }`. `current` is the `board` URL param, so the trigger always
  follows the URL (RISK-TT-031-01).
- **Header markup:** the old `<nav aria-label="Boards" … overflow-x-auto>` becomes
  `<nav aria-label="Project" className="flex min-w-0 flex-1 flex-wrap items-center gap-1">`, holding the
  `BoardMenu`, the divider, and the Ideas, Canvas, Roadmap and Analytics `NavLink`s exactly as today (same
  visibility rules). No `overflow-x-auto`; the row wraps on a narrow screen instead of scrolling (REQ-TT-031-06).
  The "+" button leaves the nav (it moves into the menu).

```
<nav aria-label="Project">
  <button aria-haspopup="menu" aria-expanded aria-label="Board: Sprint" class="tab, active style on a board page">
    <span dot/> <span class="truncate max-w-[12rem]">Sprint</span> <ChevronDown/>
  </button>
  <!-- portal, while open -->
  <div role="menu" aria-label="Boards">
    <div role="group">                                     (RadioGroup, value = current slug)
      <a role="menuitemradio" aria-checked="true"  href="/p/x/b/sprint"><dot/> Sprint <Check/></a>
      <a role="menuitemradio" aria-checked="false" href="/p/x/b/bugs"><dot/> Bugs</a>
    </div>
    <div role="separator"/>                                (admins only)
    <div role="menuitem"><Plus/> New board</div>           (admins only, onSelect = setCreating(true))
  </div>
  <span divider/> <a>Ideas</a> <a>Canvas</a> <a>Roadmap</a> <a>Analytics</a>
</nav>
```

- **Trigger:** styled like an active tab on a board page and like an idle tab elsewhere. Visible text is the
  board's name (truncated) with its colour dot, or "Boards" (D6). Accessible name `Board: <name>` or `Boards`,
  so a screen reader says what the button switches (the visible name is part of the accessible name).
- **Items:** each board is a `DropdownMenuRadioItem asChild` around a router `<Link to="/p/<slug>/b/<board>">`,
  in the order of `useAllBoards()` filtered to the project (already board order). A link keeps history,
  middle-click and "open in new tab" (REQ-TT-031-03). Radix gives the arrow keys, typeahead, Escape and focus
  return (REQ-TT-031-05).
- **New board:** `DropdownMenuItem onSelect={() => setCreating(true)}` opens the existing `NewBoardDialog`;
  shown when `project.my_role === "admin"` (the server still checks `administer`).
- **Phones:** the same component; the content is limited to `max-h-[60vh] overflow-y-auto` and
  `max-w-[calc(100vw-2rem)]`, so a long list scrolls inside the menu, never the header.
- **e2e (D5):** `analytics.spec.ts:87`, `analytics-people.spec.ts:94` and `roadmap.spec.ts:308` change from
  `getByRole("navigation", { name: "Boards" }).getByRole("link", { name: "Board" })` to
  `getByRole("button", { name: "Board: Board" })`.

## Decisions
| Decision | Rationale | Rejected alternatives (one line each) | ADR |
|---|---|---|---|
| Radix dropdown menu (D4) | Keyboard, roles, focus return and typeahead from a reviewed library of the family already used. | `<details>` like ExportMenu: no arrow keys or focus return without custom code. `<select>`: no dots, no "New board". | ADR-0010 |
| Always a dropdown (D1) | One markup and one test path; no measuring. | Tabs until they overflow: `ResizeObserver`, two markups, two tests. | |
| Board items are router links | URL, Back and new-tab behave as with tabs. | `onSelect` + `navigate()`: no middle-click or new tab. | |
| `BoardMenu` lives in `ProjectLayout.tsx` | Used once; no new file beyond the shared ui wrapper. | A `features/projects/BoardMenu.tsx`: a file for 40 lines used once. | |
| Nav wraps instead of scrolling | Nothing scrolls out of view at 390 px. | Keep `overflow-x-auto`: the original problem on phones. | |

## Software items and interfaces
| Item | Change | Interface / contract | Requirements |
|---|---|---|---|
| `frontend/package.json`, lock file | `@radix-ui/react-dropdown-menu` 2.2.1 | SOUP | REQ-TT-031-05 |
| `frontend/src/components/ui/dropdown-menu.tsx` | new wrapper | Radix parts listed above | REQ-TT-031-02, 05 |
| `frontend/src/features/projects/ProjectLayout.tsx` | `BoardMenu`, header nav | `/p/<slug>/b/<board>` routes (unchanged) | REQ-TT-031-01 to 06 |
| `e2e/tests/board-switcher.spec.ts` | new | | REQ-TT-031-01 to 06 |
| `e2e/tests/analytics.spec.ts`, `analytics-people.spec.ts`, `roadmap.spec.ts` | one locator each | | REQ-TT-031-01 |

## SOUP changes
`@radix-ui/react-dropdown-menu` 2.2.1 (MIT, released 2026-10-12), with `@radix-ui/react-menu` 2.2.1 and its
Radix primitives, several of which `@radix-ui/react-dialog` already installs. Details and audit in ADR-0010.
