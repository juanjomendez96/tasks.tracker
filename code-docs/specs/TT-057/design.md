---
title: "Design: TT-057"
summary: "Status: G3 approved by the main session on the maintainer's behalf (delegation, 2026-11-07). No ADR: view state moves from React state to the URL and, for the canvas position, to the browser; nothing on the server, easy to."
type: "spec"
status: "done"
tags: ["spec", "tt-057"]
aliases: ["TT-057"]
related: []
updated: 2026-11-07
---

# Design: TT-057

_Status: G3 approved by the main session on the maintainer's behalf (delegation, 2026-11-07). No ADR: view state
moves from React state to the URL and, for the canvas position, to the browser; nothing on the server, easy to
reverse._

## Rule
View state lives in the URL: what is open (dialog, panel, list), tabs, views, search text and list filters.
Per-person view preferences that are not "what I am looking at" (collapsed columns, the sidebar, the canvas
position) live in guarded `localStorage`. Forms and editor drafts stay in React.

## `useDialogParam(name)` (`lib/searchParams.ts`)
Next to `useSetSearchParam`, built the same way from `window.location.search` (TT-015).
- `open(value)`: when the parameter is not in the URL yet, **push** a history entry with the parameter and
  the history state `{ dialog: name }`; when it is (a linked task opened inside the dialog), **replace** it
  and keep the state.
- `close()`: when the current history entry carries `{ dialog: name }` (the dialog was opened here), go
  back one entry (`navigate(-1)`), which is the page without the dialog; otherwise (a copied link, a link
  from another page) replace the URL without the parameter. So Close leaves no extra entry, and Back after
  opening closes the dialog.
- `drop()`: replace without the parameter (missing item, REQ-06).
The open item is always derived from the URL: `id = Number(params.get(name))`, looked up in the data the
page already has. When that data has loaded and the id is not in it, the page calls `drop()` in an effect.

## Pages
- **Board:** `task` via `useDialogParam`; `open` state removed. The dialog task is looked up in the board
  view; a linked task on another board still navigates to its board with `?task=`. `setFilters` keeps a
  `task` that is in the URL (filters cannot change while the modal dialog is open, but a saved-view click
  must never drop it).
- **My work:** the same helper for its existing `task` parameter; a missing task is dropped.
- **Roadmap:** `task` via the helper; the bar is found in the roadmap's lanes or unscheduled list
  (`board_slug` for the dialog's board view); not found once loaded → `drop()`.
- **Ideas:** `idea` via the helper (list click and after "New idea"); looked up in the project's ideas
  (`all`); `/ideas` project picker is `project=<id>` via `useSetSearchParam`.
- **Users:** `view` (`access`, default people), `q`, `removed=1` via `useSetSearchParam`; `user` via the
  helper, dropped when the users have loaded and the id is not among them.
- **Canvas:** `note` (selection) via `useSetSearchParam` (a selection, no history entry); `thread` via the
  helper; both dropped when the canvas has loaded without that note. Pan and zoom: `canvas/position.ts`,
  `tt.canvas.<projectId>` holding `{x, y, z}`, read once the project is known and written on every change,
  every access in `try`, a bad value ignored (like `board/collapsed.ts`).
- **Analytics:** `drill` holds the picked list as JSON (`DrillQuery` plus its label), via
  `useSetSearchParam`; a filter change clears it as before. A value that does not parse, or lacks `kpi`,
  means no list. It is a panel on the page, not a dialog, so it replaces instead of pushing.

## Tests
`e2e/tests/reload-state.spec.ts`: per page of the audit, open the state, `page.reload()`, check it; Back
closes the board dialog; Close then Back leaves the board; missing task and hidden idea are dropped without
an error. Evidence: the board dialog after a reload, the Users page after a reload.

## Rejected alternatives
- Replace (no history entry) on open: Back would leave the page instead of closing the dialog.
- Push on open and replace on close: Close leaves a duplicate entry, so the next Back seems to do nothing.
- Fetching an item by id for a dialog parameter: a 404 would tell hidden from deleted, and costs a request.
- Canvas position in the URL: it changes on every pointer move and is a personal preference, not a link.
- Saving scroll positions: the browser's restoration is enough for now (follow-up idea).
