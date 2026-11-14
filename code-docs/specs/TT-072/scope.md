---
title: "Scope: TT-072 Drafts while editing tasks and ideas: tell a saved field from an unsaved draft"
summary: "Change type: UI change, released as fix: (patch) per the maintainer's standing rule. Status: G1 approved by the main session on the maintainer's behalf (the maintainer approved the proposed decisions D1-D3 on 2026-11-13); see."
type: "spec"
status: "done"
tags: ["spec", "tt-072"]
aliases: ["TT-072"]
related: []
updated: 2026-11-13
---

# Scope: TT-072 Drafts while editing tasks and ideas: tell a saved field from an unsaved draft

_Change type: UI change, released as `fix:` (patch) per the maintainer's standing rule. Status: G1 approved
by the main session on the maintainer's behalf (the maintainer approved the proposed decisions D1-D3 on
2026-11-13); see log.md._

## Problem report
- **Observed:** the task and idea dialogs are click-to-edit (`features/board/Inline.tsx`). While editing,
  nothing says whether the text is saved or only typed. Closing the dialog, clicking away (title) or
  reloading loses a half-written description, output, idea field or comment. TT-057 left "unsaved text in an
  open editor" out of scope.
- **Expected:** typed text is kept as a draft until it is saved or discarded; a draft looks different from a
  saved field and says so in words; cards and rows show that I have a draft; a draft is never overwritten by a
  change from elsewhere.
- **How to reproduce:** open a task, click the description, type, close the dialog (or reload), reopen: the
  text is gone.

## Goal
Nothing a person types into a task or idea is lost until they save or discard it, and they can always tell a
saved field from a draft.

## Decisions (D1-D3 approved with the scope)
| # | Question | Decision |
|---|---|---|
| D1 | Where drafts live | Guarded `localStorage`, key `tt.drafts.<username>`: a per-person, per-browser preference, never the server or the URL. |
| D2 | Which fields | Task: title, description, output, new comment. Idea: title, problem, expected outcome, notes. Pickers and one-click properties (priority, dates, tags, column, assignee) save at once as today. |
| D3 | New items | The New idea dialog and the New personal task dialog keep a draft, same mechanism. |

Decisions by the building agent (for G2+G3):
| # | Question | Decision |
|---|---|---|
| D4 | Escape and closing | Escape in an editor and closing the dialog leave the editor and keep the draft (never discard, never prompt). Discarding is always an explicit button. |
| D5 | Changed elsewhere | The draft remembers the saved text it started from (`base`). If the saved text is no longer `base`, the field says so and offers Show saved version, Keep my draft, Discard; Save then reads "Save anyway". Same lesson as TT-067. |
| D6 | Limits | 100,000 characters per draft, 50 drafts, 30 days since the last change; oldest dropped first. |
| D7 | Sign-out | Drafts stay when the session expires or is ended otherwise (that is when a draft saves the person). An explicit Sign out deletes that person's drafts, because they are plain text in a possibly shared browser (maintainer, 2026-11-13). |
| D8 | Lane quick add | Not covered: it already creates the task when the input loses focus, so it holds no unsaved state worth keeping. |

## In scope
`lib/drafts.ts` (store, no React), `useDraft` hook, `Inline.tsx` (`InlineText`, `InlineMarkdown` take an
optional `draftKey`; without it they behave exactly as today), `TaskComments.tsx` (`CommentThread` optional
`draftKey`), `TaskDialog.tsx`, `IdeaDialog.tsx`, `NewIdeaDialog.tsx`, New personal task (Home), the dialogs'
draft count, the draft marker on task cards, idea rows and cards and My tasks rows, a `--note-yellow` based
draft style, tests, CLAUDE.md, README.

## Out of scope
- Drafts on the server or across devices (idea for later if asked).
- Drafts for column names, milestones, canvas notes and groups, custom field values, subtask or link adders,
  the lane quick add, settings.
- A diff view of draft against saved text beyond showing the saved version beside it.
- Restoring the cursor or scroll position; any MCP tool or REST route (nothing reaches the server).
- Images in the editors (TT-071, built in parallel).

## Affected software items
Frontend only (class A). No backend, migration or MCP change.

## Regulatory impact screen
Not a medical device; no regulated data. Draft text may hold personal details the person typed; it stays in
their own browser (see RISK-TT-072-04).
