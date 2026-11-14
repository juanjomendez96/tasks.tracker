---
title: "Requirements: TT-072"
summary: "Requirements of TT-072: Guarded, per-person storage; Limits; What is kept and 17 more."
type: "spec"
status: "done"
tags: ["spec", "tt-072"]
aliases: ["TT-072"]
related: []
updated: 2026-11-13
---

# Requirements: TT-072

_EARS wording. Status: G2 approved by the main session on the maintainer's behalf (2026-11-13). Total: 20 requirements._

### REQ-TT-072-01: Guarded, per-person storage
- **Statement:** The draft store shall keep drafts in `localStorage` under `tt.drafts.<username>`, read and write only inside try/catch, and treat missing, blocked or malformed storage as "no drafts" without throwing.
- **Test:** TEST-TT-072-01 (store unit test)

### REQ-TT-072-02: Limits
- **Statement:** The draft store shall keep at most 100,000 characters per draft, 50 drafts, and drafts changed in the last 30 days, dropping the oldest first, and shall refuse a draft over the size limit (reporting it) instead of truncating it.
- **Test:** TEST-TT-072-02 (store unit test)

### REQ-TT-072-03: What is kept
- **Statement:** WHEN a person types in a task's title, description or output, an idea's title, problem, expected outcome or notes, or the comment box of a task, the UI shall keep the text as a draft keyed by the item and field; text equal to the current saved value (so an empty comment, or a title typed back to the saved one with spaces around it) is no draft, and a draft edited back to the text it started from is still one while the saved value is another.
- **Test:** TEST-TT-072-03

### REQ-TT-072-04: Restore
- **Statement:** WHEN a task or idea with a draft is opened or the page is reloaded, the field shall show the draft in place of the saved text, marked as a draft, with Continue editing, Save and Discard.
- **Test:** TEST-TT-072-04

### REQ-TT-072-05: Draft is visibly not saved
- **Statement:** A field with a draft shall look different from a saved field (dashed border, `--note-yellow` tint, a "Draft" badge with an icon, so colour is never the only cue), and its editor shall say "Draft — not saved", "Saving…" or "Saved" in text.
- **Test:** TEST-TT-072-05

### REQ-TT-072-06: Save
- **Statement:** WHEN a draft is saved successfully the draft shall be removed and the field shown as saved; IF the save fails the draft shall stay and the error shall show.
- **Test:** TEST-TT-072-06

### REQ-TT-072-07: Discard
- **Statement:** WHEN a person discards a draft the field shall show the saved text again and the draft shall be removed.
- **Test:** TEST-TT-072-07

### REQ-TT-072-08: Changed elsewhere
- **Statement:** IF the saved value of a field with a draft is no longer the one the draft started from, the UI shall keep the draft unchanged, say that the saved version changed, and offer Show saved version, Keep my draft and Discard; Save shall read "Save anyway".
- **Test:** TEST-TT-072-08

### REQ-TT-072-09: Leaving keeps drafts
- **Statement:** WHEN a dialog with drafts is closed (button, backdrop or Escape) the drafts shall be kept without a prompt, and an open dialog shall show how many drafts it holds.
- **Test:** TEST-TT-072-09

### REQ-TT-072-10: Markers
- **Statement:** A task card, an idea list row, an idea board card and a My tasks row shall show a "Draft" marker with an accessible name when the person has a draft for that task or idea.
- **Test:** TEST-TT-072-10

### REQ-TT-072-11: New items
- **Statement:** The New idea and New personal task dialogs shall keep their text as a draft until the item is created or the draft is discarded.
- **Test:** TEST-TT-072-11

### REQ-TT-072-12: A draft that cannot be kept
- **Statement:** IF a draft cannot be kept (storage blocked or full, or the draft too large) the UI shall say "This draft is not kept in this browser" next to the field and keep the text on screen.
- **Test:** TEST-TT-072-12

### REQ-TT-072-13: Several tabs
- **Statement:** WHEN another tab changes the person's drafts the UI shall show them, except that it shall never replace the text of an editor that has focus.
- **Test:** TEST-TT-072-13

### REQ-TT-072-14: Deleting an item
- **Statement:** WHEN a task or idea is deleted by the person, the UI shall remove its drafts.
- **Test:** TEST-TT-072-14

### REQ-TT-072-15: Contrast
- **Statement:** Every text and button drawn in or beside a draft (badge, status, notice, links, Save/Continue/Discard, the saved version, the comment box's Discard) shall keep 4.5:1 (7:1 in High contrast) against what is behind it, tint included, in every theme preset, light and dark.
- **Test:** TEST-TT-072-15

### REQ-TT-072-16: Phone
- **Statement:** On a phone the draft actions shall be at least 44px high and no page shall scroll sideways.
- **Test:** TEST-TT-072-16

### REQ-TT-072-17: Reduced motion
- **Statement:** The draft style shall add no animation outside the `theme.css` tokens, so `prefers-reduced-motion` turns it all off.
- **Test:** TEST-TT-072-17

### REQ-TT-072-18: Other editors unchanged
- **Statement:** Editors without a draft key (column names, milestones, canvas groups) shall behave as before.
- **Test:** TEST-TT-072-18

### REQ-TT-072-19: Sign-out
- **Statement:** WHEN a person clicks Sign out the UI shall delete that person's drafts (`tt.drafts.<username>`) from the browser; WHEN the session expires or is ended otherwise, the drafts shall stay.
- **Test:** TEST-TT-072-19

### REQ-TT-072-20: Posting a comment keeps what was typed meanwhile
- **Statement:** WHEN a comment is posted, the comment box shall lose only the text that was sent; text typed while the request was in flight shall stay in the box as the draft.
- **Test:** TEST-TT-072-20
