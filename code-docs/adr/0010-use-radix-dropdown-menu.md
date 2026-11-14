---
title: "ADR-0010: Use the Radix dropdown menu for menus"
summary: "We will add @radix-ui/react-dropdown-menu at the exact version 2.2.1 (no range), released on 2026-10-12, more than two weeks before this change. A thin wrapper frontend/src/components/ui/dropdown-menu.tsx (shadcn style, tokens."
type: "adr"
status: "Accepted"
tags: ["adr", "decision"]
aliases: ["ADR-0010", "TT-031"]
related: []
updated: 2026-11-04
---

# ADR-0010: Use the Radix dropdown menu for menus

- **Status:** Accepted
- **Date:** 2026-11-04
- **Change:** TT-031
- **Requirements:** REQ-TT-031-02, REQ-TT-031-05
- **Risks:** RISK-TT-031-02, RISK-TT-031-04
- **Software items:** Frontend (`components/ui`, `features/projects`), class A (Tasks Tracker is not a medical device; see `docs/samd/config.md`)
- **Supersedes:** N/A

_Save as `docs/adr/<NNNN>-<slug>.md`. Once Accepted, never edit this file except to set the status to
`Superseded by ADR-NNNN` or `Deprecated`; record a changed decision in a new ADR._

## Context
TT-031 replaces the row of board tabs in the project header with a dropdown that must be operable with the
keyboard (arrow keys, Enter, Escape with focus back on the trigger) and expose menu roles. The frontend has no
menu component: `src/components/ui` holds badge, button, colour picker, confirm dialog and dialog, and the only
Radix packages installed are `@radix-ui/react-dialog` and `@radix-ui/react-slot`. The one existing popup menu,
`ExportMenu.tsx`, is a native `<details>` element without arrow-key navigation or focus return.

## Decision
We will add `@radix-ui/react-dropdown-menu` at the exact version `2.2.1` (no range), released on 2026-10-12,
more than two weeks before this change. A thin wrapper `frontend/src/components/ui/dropdown-menu.tsx`
(shadcn style, tokens from `theme.css`) is the only file that imports it; features import the wrapper. It
exports only the parts in use.

## Software of unknown provenance (SOUP) facts
- **Name and version:** `@radix-ui/react-dropdown-menu` 2.2.1, pinned exactly. It depends on
  `@radix-ui/react-menu` 2.2.1 and Radix primitives (`react-id`, `primitive`, `react-context`,
  `react-primitive`, `react-compose-refs`, `react-use-controllable-state`), fixed in `frontend/package-lock.json`.
- **Licence:** MIT (`npm view @radix-ui/react-dropdown-menu license`).
- **Released:** 2026-10-12.
- **Bundle impact (vite build of this change):** the main chunk is 790 kB, 236 kB gzip, with the menu in
  it (the header is on every project page). A size before this change was not measured separately.
- **Audit:** `npm audit --omit=dev` on the lock file, run on 2026-11-04, reports no known vulnerabilities.
- **Anomalies:** none known.

## Alternatives considered
- **Native `<details>` (as `ExportMenu`):** no dependency, but arrow keys, typeahead, focus return and roles
  would be our own code to write and test.
- **A `<select>` (as `PickBadge`):** keyboard-native, but cannot show colour dots or a "New board" action.
- **cmdk (already installed):** a command palette, not a menu button; a search box was declined (TT-031 D2).

## Consequences
- **Easier:** later menus (for example the Export menu) can reuse the same wrapper; behaviour matches the
  Radix dialog already in use.
- **Harder:** one more SOUP item to pin and audit on each bump.
- **Safety, security and privacy:** renders labels and links only; handles no personal data.
- **Verification:** `e2e/tests/board-switcher.spec.ts` (TEST-TT-031-05) proves the keyboard behaviour.
