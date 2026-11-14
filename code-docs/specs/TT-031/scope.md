---
title: "Scope: TT-031 A dropdown to choose the board"
summary: "Change type: improvement (released as fix:, patch). Ticket: TT-031. Status: G1 approved (relayed, 2026-11-04)."
type: "spec"
status: "done"
tags: ["spec", "tt-031"]
aliases: ["TT-031"]
related: []
updated: 2026-11-04
---

# Scope: TT-031 A dropdown to choose the board

_Change type: improvement (released as `fix:`, patch). Ticket: TT-031. Status: G1 approved (relayed, 2026-11-04)._

## Goal
The project header chooses the shown board from one dropdown instead of a row of board tabs, so the
header never scrolls sideways and Ideas, Canvas, Roadmap and Analytics stay in view however many boards
a project has.

## Problem report
- **Observed:** `ProjectLayout.tsx` renders every board as a tab inside `<nav aria-label="Boards">` with
  `overflow-x-auto`. With many boards the row scrolls sideways and pushes Ideas, Canvas, Roadmap and
  Analytics out of view; on a phone this happens with two or three boards.
- **Expected:** one control that names the current board and opens a list of every board; the other
  project pages stay visible as tabs next to it.
- **How to reproduce:** a project with ten boards; open any board at 1280 px or at 390 px width.

## Decisions (proposals, to confirm at G1)
| # | Question | Options | Proposal |
|---|---|---|---|
| D1 | Always a dropdown, or tabs while they fit? | (a) always a dropdown; (b) tabs while they fit, a dropdown once they overflow (measuring the row on resize, two markups, two sets of tests) | **(a) always a dropdown.** One markup, one test path, no layout measuring; the header looks the same with 1 or 30 boards. |
| D2 | A search box in the menu? | (a) no; (b) a filter field at the top of the menu (cmdk is already installed) | **(a) no** (YAGNI). Radix menus already jump to an item by typing its first letters. Note it as an idea if a project grows past about 20 boards. |
| D3 | Where boards are reordered | (a) Settings → Boards only, as today; (b) drag in the menu as well | **(a) Settings → Boards.** The menu only lists and switches. |
| D4 | Which menu component | (a) add `@radix-ui/react-dropdown-menu` (exact pin 2.2.1, MIT, released 2026-10-12), same family as the installed `@radix-ui/react-dialog`; (b) reuse the native `<details>` pattern of `ExportMenu.tsx` (no new dependency, but no arrow-key navigation, focus return or typeahead: the keyboard criterion would be hand-written); (c) a plain `<select>` like `PickBadge` (no colour dots, no "New board" entry) | **(a) the Radix dropdown menu.** Nothing in `src/components/ui` is a menu and no Radix menu package is installed (only `react-dialog` and `react-slot`). The ticket asks for a Radix menu operable with the keyboard, which (b) and (c) cannot give without custom code. It is new SOUP, so ADR-0010 (Proposed). A thin `components/ui/dropdown-menu.tsx` wrapper in the shadcn style. |
| D5 | Existing e2e tests that find a board as a link inside `navigation "Boards"` | (a) update them in this change to read the dropdown's trigger; (b) keep a hidden `nav "Boards"` for them | **(a) update them.** The three assertions listed below only check that the user landed on the board; they will read the trigger's name instead. No markup kept only for tests. |
| D6 | Trigger text on the project's other pages (Ideas, Canvas, Roadmap, Analytics, Settings) | (a) neutral "Boards"; (b) the last board visited | **(a) "Boards"**, as the ticket says; remembering the last board is new state (YAGNI). |

### Decisions (maintainer, relayed 2026-11-04)
| # | Decision |
|---|---|
| D1 | Always a dropdown. |
| D2 | No search box. |
| D3 | Reorder stays in Settings → Boards. |
| D4 | `@radix-ui/react-dropdown-menu` at an exact pinned version (2.2.1, or the current release at least two weeks old). ADR-0010 stays Proposed until the maintainer accepts it. |
| D5 | Update the three e2e assertions. |
| D6 | The trigger reads "Boards" on the project's other pages. |

### e2e tests that rely on the board tabs (D5)
- `e2e/tests/analytics.spec.ts:87`: `getByRole("navigation", { name: "Boards" }).getByRole("link", { name: "Board" })`
- `e2e/tests/analytics-people.spec.ts:94`: same locator
- `e2e/tests/roadmap.spec.ts:308`: same locator

No e2e test clicks a board tab or the "New board" (+) button. Tests that click the Ideas, Canvas,
Roadmap and Analytics tabs by `getByRole("link", { name, exact: true })` keep working: those stay links.
`analytics-boards.spec.ts` uses a *table* named "Boards", unrelated.

## In scope
- A board dropdown in `ProjectLayout`'s header replacing the board tabs and the "+" button: a trigger
  with the current board's colour dot and name (or "Boards"); a menu of every board in board order with
  its dot, the current one marked; picking one navigates to `/p/<project>/b/<board>`; "New board" for
  project admins opens the existing `NewBoardDialog`.
- Ideas, Canvas, Roadmap and Analytics tabs unchanged in behaviour, no longer in a sideways-scrolling row.
- The same dropdown on phones (< 768 px).
- The three e2e assertions above; a new Playwright test with evidence `board-switcher`.
- README and CLAUDE.md lines about the header.

## Out of scope
- Search or filtering in the menu (D2), reordering boards in the menu (D3), remembering the last board (D6).
- Renaming, recolouring or deleting boards from the menu (Settings → Boards stays the place).
- Any change to the Settings gear, the sidebar, routing or the board API.

## Affected software items
| Item | Safety class | How it is affected |
|---|---|---|
| Frontend (`features/projects/ProjectLayout.tsx`, new `components/ui/dropdown-menu.tsx`, `package.json`) | A | Header markup; one new Radix package. |
| Backend API, MCP server, Database | A | None. |

## Regulatory impact screen
| Question | Answer | Notes |
|---|---|---|
| Can this change affect patient safety or a clinical output? (ISO 14971) | no | Not a medical device. |
| Does it change how personal or health data is collected, stored, shared or deleted? (GDPR) | no | |
| Does it touch authentication, authorization, secrets, network exposure or logging? (ISO 27001) | no | "New board" stays admin-only in the UI; the server still checks `administer`. |
| Does it create, change or delete a GxP record or its audit trail? (ALCOA+) | no | |
| Does it add or update third-party software (SOUP)? (IEC 62304) | yes (with D4 (a)) | `@radix-ui/react-dropdown-menu` 2.2.1 and its `@radix-ui/react-menu` dependencies; ADR-0010. |
| Does it change user-facing behavior, labeling or instructions for use? | yes | README "Projects and boards" updated. |

## Safety impact
None.
