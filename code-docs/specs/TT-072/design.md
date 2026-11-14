---
title: "Design: TT-072"
summary: "Status: G3 approved with G2 (2026-11-13). Frontend only. ADR-0017 records the storage decision."
type: "spec"
status: "done"
tags: ["spec", "tt-072"]
aliases: ["TT-072"]
related: []
updated: 2026-11-13
---

# Design: TT-072

_Status: G3 approved with G2 (2026-11-13). Frontend only. ADR-0017 records the storage decision._

## Store (`frontend/src/lib/drafts.ts`, pure TypeScript, no React, no `@/` imports)
- One JSON value at `tt.drafts.<username>`: `{ [key]: { text, base, at } }`. `key` is `task:<id>:title|description|output|comment`, `idea:<id>:title|problem|outcome|body`, `new:idea`, `new:task`. `base` is the saved text the draft started from; `at` is the epoch ms of the last change.
- API: `readDrafts(username)`, `putDraft(username, key, text, base) -> "kept" | "too-large" | "unavailable"`, `removeDraft(username, key)`, `removeItemDrafts(username, prefix)`, `draftCount(drafts, prefix)`. Every storage access is guarded; a malformed value reads as `{}`; each entry is validated.
- Limits applied on write and read: 100,000 characters per draft, 50 drafts, 30 days; oldest dropped first. A text equal to `base` or empty removes the entry.
- `useDrafts(username)` uses `useSyncExternalStore` over an in-tab listener set plus the `storage` event (other tabs).

## Field behaviour (`useDraft.ts`)
`useDraft(key, saved)` -> `{ draft, state, changedElsewhere, change(text), discard(), keepMine(), saved(), kept }`:
- `draft` is the stored entry for `key` (or none). `change` writes through at once (one `setItem` of a capped value; no debounce, so a reload or crash loses nothing).
- `changedElsewhere` = a draft exists and `saved !== draft.base`. The draft is never rewritten by a refetch; `keepMine` sets `base` to the current saved text.
- `state`: `idle` | `draft` ("Draft — not saved") | `saving` | `saved` (shown for 2 s after a successful save, `aria-live="polite"`).
- The editor keeps its text in the store only; a local React state mirrors it while the editor has focus so a storage event never replaces the text being typed (REQ-13).

## UI
- `InlineText` / `InlineMarkdown` get an optional `draftKey`. Without it, the code paths are the ones that exist today. With it:
  - not editing, draft present: the field renders the draft text inside a draft frame (`.draft-field`: dashed `ink-soft` border, `color-mix(--note-yellow 55%, --surface)` background), a `Draft` badge (pencil icon) and the status line with Continue editing, Save, Discard. Clicking the text also continues.
  - editing: same frame; status line under the editor; Escape leaves the editor and keeps the draft; the old Cancel becomes Discard draft.
  - changed elsewhere: an inline notice "The saved version changed while you had a draft." with Show saved version (renders the saved text under the draft), Keep my draft, Discard; Save reads "Save anyway".
  - the title (`InlineText`) still saves on Enter or blur as today; a draft exists only until then, and after a reload or a closed dialog it shows as a draft with Save and Discard. A failed save keeps the draft.
  - storage refused: the status line adds "This draft is not kept in this browser".
- `CommentThread` gets an optional `draftKey` (tasks only; canvas notes pass none): the box shows the draft frame and the status line when text is typed; Comment clears it after the post succeeds.
- Dialogs: `TaskDialog` and `IdeaDialog` show a "N drafts" chip in the `TaskBar` (title attribute lists the fields). Closing never prompts.
- `DraftMarker` (`DraftParts.tsx`): a small pencil icon + "Draft" with `aria-label="You have an unsaved draft"`, on `TaskCard`, idea list rows, `IdeasBoard` cards and My tasks rows, from `useDrafts` (`hasDraftFor(prefix)`).
- `NewIdeaDialog` and `NewPersonalTask`: `useDraft("new:idea")` for the title (the project pick is not a draft); cleared on create or Discard.
- Deleting a task or idea calls `removeItemDrafts`.
- Style tokens only: `--note-yellow`, `--surface`, `--ink`, `--ink-soft`; `tests/test_draft_contrast.py` checks them for every preset. No animation is added; the badge appears with the existing `animate-fade-in` token. Phone: status-line actions are `min-h-11` under `max-md:`; the status line wraps.

## Alternatives rejected
- Server-side drafts (D1): more code, a migration, REST and MCP coverage entries; no ask yet.
- A blocking "unsaved changes" prompt on close: contradicts the ticket ("no blocking prompt").
- Saving on every keystroke to the task: pollutes the history (each PATCH is a history row).
- Debounced storage writes: a reload inside the debounce window would lose text; a write per keystroke of a capped value is cheap.
- A third-party form-state library: YAGNI.

## Sign-out
`removeAllDrafts(username)` runs in the Sign out handler (`UserMenu`) before the request; session expiry (401) never calls it.

## Notes added at review
- `lib/drafts.ts` registers one `storage` listener for the page's whole life, the first time anything subscribes (accepted: it is one small handler and the page never unsubscribes it).
- A draft's 30 days and the 50-draft cap count from its last keystroke (`at`), not from when it was started (accepted).
- Every card and row asks for the drafts: `cachedDrafts(raw)` parses the stored text once and shares the (frozen) result; writers use `readDrafts`, which parses afresh.
- A draft is removed when its text equals the *current* saved text (`putDraft(..., base, saved)`), not `base`: a stale draft edited back to its old base stays a draft.
- Posting a comment clears only what was sent (`CommentThread.submit`): text typed while the POST was in flight is kept, as a remainder when it starts with the sent text.
- Link colour inside `.draft-field` is `ink` and underlined: the accent colour misses 4.5:1 on the tint. The "not kept" notice uses `ink` with an icon, not the priority red (a project's own colour). e2e `drafts-contrast.spec.ts` measures the drawn colours in all presets, light and dark, with transitions off (a button's colour change is a 150 ms transition that a screenshot can catch half way).
