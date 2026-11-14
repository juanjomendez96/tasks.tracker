---
title: "Scope: TT-057 Reloading the page keeps what was on screen"
summary: "Change type: bug fix (UX), released as fix: (patch). Ticket: TT-057. Built together with TT-055 on one branch and one PR (CI minutes). Status: G1 approved by the main session on the maintainer's behalf (delegation, 2026-11-07);."
type: "spec"
status: "done"
tags: ["spec", "tt-057"]
aliases: ["TT-057"]
related: []
updated: 2026-11-07
---

# Scope: TT-057 Reloading the page keeps what was on screen

_Change type: bug fix (UX), released as `fix:` (patch). Ticket: TT-057. Built together with TT-055 on one branch
and one PR (CI minutes). Status: G1 approved by the main session on the maintainer's behalf (delegation,
2026-11-07); see log.md._

## Problem report
- **Observed:** after a reload, a copied link or Back/Forward, open dialogs, the Users page's view and search,
  the canvas position and some list choices are gone; they lived only in React state.
- **Expected:** a reload shows the same page with the same open dialog, tab, view, filters and search; Back
  after opening a dialog closes it; closing a dialog removes its parameter.
- **How to reproduce:** open a task by clicking its card, press reload: the board shows without the dialog.

## Audit of every route in `App.tsx` (before the change)
"Kept" means it survives a reload. Forms and editors (a half-typed title, a create or confirm dialog) are
out of scope: they hold unsaved input, not "what I am looking at".

| Route | View state | Before | After |
|---|---|---|---|
| `/` | redirect to the first project; "Create a project" form | n/a (form) | unchanged |
| `/p/:slug` (layout) | board picked from the menu (route), project tabs (route); "New board" form | kept (route) | unchanged |
| `/p/:slug/b/:board` | filters and saved view (`q`, `priority`, `tags`, ...) | kept (URL) | kept; plus `milestone` (TT-055) |
| | task dialog opened from a card | **lost** (`?task=` read once, then removed) | `task=<id>` |
| | linked task or subtask opened inside the dialog | **lost** | `task=<id>` (replaces the open one) |
| | collapsed columns | kept (`localStorage`, TT-014) | unchanged |
| | phone: which lane is in view, Filters sheet open | lost (scroll position, transient sheet) | out of scope (scroll) |
| `/p/:slug/ideas`, `/ideas` | tab, sort, tag | kept (URL) | unchanged |
| | idea dialog opened from the list or right after "New idea" | **lost** (`?idea=` read, never written) | `idea=<id>` |
| | `/ideas` project picker | **lost** (`useState`) | `project=<id>` |
| | New idea, Promote forms | lost | out of scope (forms) |
| `/p/:slug/canvas` | pan and zoom | **lost** (`useState`) | per project in guarded `localStorage` |
| | selected note | **lost** | `note=<id>` |
| | comment thread dialog | **lost** | `thread=<id>` |
| | note text being edited; "Make idea"/"Make task" and delete dialogs | lost | out of scope (editor, forms) |
| `/p/:slug/analytics` | tab, period, board, tag, review column, forecast target | kept (URL) | unchanged |
| | drill-down list (the tasks behind a number) | **lost** (`useState`) | `drill=<query>` |
| | task dialog opened from a drill-down row | **lost** (`useState`) | `task=<id>` |
| | task dialog opened from a Blockers row or a Flow chart dot | lost (`useState`) | not changed: follow-up idea (each list loads per tab, so one `task` parameter cannot tell which list holds it) |
| `/p/:slug/analytics/reports/:runId` | the run (route) | kept | unchanged |
| `/p/:slug/roadmap` | zoom, board, tag, window | kept (URL) | kept; plus `milestone` (TT-055) |
| | task dialog of a bar or unscheduled task | **lost** (`useState`) | `task=<id>` |
| | highlighted bar (hover/focus) | lost (transient) | unchanged |
| `/p/:slug/settings` | section tab (hash), board (`?board=`) | kept | unchanged |
| `/me` | status, grouping, filters | kept (URL) | unchanged |
| | task dialog | kept (`?task=`, replace) | `task=<id>`; Back closes it |
| `/me/personal` | redirect | n/a | unchanged |
| `/sessions` | filters, selected session | kept (URL) | unchanged |
| `/settings/security` | "password changed" note | lost (transient) | unchanged |
| `/admin/users` | People/Access view, search, "Show removed" | **lost** (`useState`) | `view=access`, `q`, `removed=1` |
| | user panel | **lost** (`useState`) | `user=<id>` |
| | New user, Reset password forms | lost | out of scope (forms) |
| `/admin/security-events` | (no filters and no paging on this page) | n/a | unchanged |
| everywhere | sidebar collapsed (`localStorage`), theme (account), ⌘K palette (transient) | kept / transient | unchanged |
| everywhere | exact scroll position of a list | browser's own restoration only | out of scope (noted) |

## Goal
Everything marked **lost** above survives a reload, a copied link and Back/Forward.

## In scope
- The URL parameters in the "After" column, written with `useSetSearchParam` (built from the current URL,
  TT-015); dialogs through one small helper that pushes a history entry on open, so Back closes it.
- Canvas pan and zoom per project in guarded `localStorage`.
- A dialog or selection parameter for something the viewer cannot see, or that was deleted, opens nothing,
  shows no error and is dropped from the URL.
- Docs: CLAUDE.md conventions ("view state lives in the URL").

## Out of scope
Unsaved editor text (drafts), forms (create, promote, reset, confirm dialogs), exact scroll positions
(the browser's restoration is kept; noted as a follow-up idea), the phone lane in view, a server-side
store of view state, Security events filters or paging (the page has none).

## Affected software items
| Item | Safety class | How it is affected |
|---|---|---|
| Frontend (board, ideas, canvas, analytics, roadmap, my work, users) | A | State read from and written to the URL. |
| Backend | A | Not changed. |

## Regulatory impact screen
| Question | Answer | Notes |
|---|---|---|
| Can this change affect patient safety or a clinical output? (ISO 14971) | no | Not a medical device. |
| Does it change how personal or health data is collected, stored, shared or deleted? (GDPR) | no | URLs carry ids, view names and the search text typed on the Users page; `localStorage` holds three numbers per canvas. |
| Does it touch authentication, authorization, secrets, network exposure or logging? (ISO 27001) | yes | A link to a hidden or deleted item must not reveal it: it opens nothing and shows no error (RISK-TT-057-01). The server's checks are unchanged. |
| Does it create, change or delete a GxP record or its audit trail? (ALCOA+) | no | |
| Does it add or update third-party software (SOUP)? (IEC 62304) | no | |
| Does it change user-facing behavior, labeling or instructions for use? | yes | Reload and Back behave as people expect; CLAUDE.md updated. |

## Safety impact
None (class A).
