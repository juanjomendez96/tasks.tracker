---
title: "Verification: TT-072"
summary: "Which test verified which requirement of TT-072, with commit, date and result."
type: "spec"
status: "done"
tags: ["spec", "tt-072"]
aliases: ["TT-072"]
related: []
updated: 2026-11-13
---

# Verification: TT-072

_One row per test run that counts as evidence. Result is `pass` or `fail`. Record the commit the run was made on._

| Test | Requirement | Command | Commit | Date | Result |
|---|---|---|---|---|---|
| TEST-TT-072-01 | REQ-TT-072-01 | `make check` (e2e `tests/drafts-store.spec.ts`) | 73ecdee | 2026-11-13 | pass |
| TEST-TT-072-02 | REQ-TT-072-02 | `make check` (e2e `tests/drafts-store.spec.ts`) | 73ecdee | 2026-11-13 | pass |
| TEST-TT-072-03 | REQ-TT-072-03 | `make check` (e2e `tests/drafts.spec.ts`, `tests/drafts-store.spec.ts`) | 73ecdee | 2026-11-13 | pass |
| TEST-TT-072-04 | REQ-TT-072-04 | `make check` (e2e `tests/drafts.spec.ts`) | 73ecdee | 2026-11-13 | pass |
| TEST-TT-072-05 | REQ-TT-072-05 | `make check` (e2e `tests/drafts.spec.ts`) | 73ecdee | 2026-11-13 | pass |
| TEST-TT-072-06 | REQ-TT-072-06 | `make check` (e2e `tests/drafts.spec.ts`) | 73ecdee | 2026-11-13 | pass |
| TEST-TT-072-07 | REQ-TT-072-07 | `make check` (e2e `tests/drafts.spec.ts`) | 73ecdee | 2026-11-13 | pass |
| TEST-TT-072-08 | REQ-TT-072-08 | `make check` (e2e `tests/drafts.spec.ts`) | 73ecdee | 2026-11-13 | pass |
| TEST-TT-072-09 | REQ-TT-072-09 | `make check` (e2e `tests/drafts.spec.ts`) | 73ecdee | 2026-11-13 | pass |
| TEST-TT-072-10 | REQ-TT-072-10 | `make check` (e2e `tests/drafts.spec.ts`, `tests/drafts-new.spec.ts`) | 73ecdee | 2026-11-13 | pass |
| TEST-TT-072-11 | REQ-TT-072-11 | `make check` (e2e `tests/drafts-new.spec.ts`) | 73ecdee | 2026-11-13 | pass |
| TEST-TT-072-12 | REQ-TT-072-12 | `make check` (e2e `tests/drafts.spec.ts`) | 73ecdee | 2026-11-13 | pass |
| TEST-TT-072-13 | REQ-TT-072-13 | `make check` (e2e `tests/drafts.spec.ts`) | 73ecdee | 2026-11-13 | pass |
| TEST-TT-072-14 | REQ-TT-072-14 | `make check` (e2e `tests/drafts-new.spec.ts`, `tests/drafts-store.spec.ts`) | 73ecdee | 2026-11-13 | pass |
| TEST-TT-072-15 | REQ-TT-072-15 | `make check` (unit `tests/test_draft_contrast.py`; later e2e `tests/drafts-contrast.spec.ts`) | review fixes | 2026-11-13 | pass |
| TEST-TT-072-16 | REQ-TT-072-16 | `make check` (e2e `tests/phone/drafts.spec.ts`) | 73ecdee | 2026-11-13 | pass |
| TEST-TT-072-17 | REQ-TT-072-17 | `make check` (e2e `tests/drafts.spec.ts`) | 73ecdee | 2026-11-13 | pass |
| TEST-TT-072-18 | REQ-TT-072-18 | `make check` (e2e `tests/drafts.spec.ts`) | 73ecdee | 2026-11-13 | pass |
| TEST-TT-072-19 | REQ-TT-072-19 | `make check` (e2e `tests/drafts-new.spec.ts`) | 73ecdee | 2026-11-13 | pass |
| TEST-TT-072-20 | REQ-TT-072-20 | e2e `tests/drafts.spec.ts` | review fixes | 2026-11-13 | pass |

`make check` (run on 7b36f0c; the later commit 73ecdee only adds trace comments to the draft specs, and those specs, 27 tests, were rerun on 73ecdee and pass): pytest 537 passed, ruff and `alembic check` clean, typecheck (web and e2e) and build clean, unit tests 140 OK, Playwright 277 passed.

## Seen failing first
- TEST-TT-072-01, -02, -03, -14 (store): the spec failed with "Cannot find module .../lib/drafts" before the module existed.
- TEST-TT-072-15: failed with ".draft-field is missing from theme.css", then, with a first version of the rule, on the status line (`ink-soft` on the dark tint reached only 3.98 to 4.23:1); the status line now uses `ink`.
- TEST-TT-072-11 (New idea, New personal task) failed on the missing status line and prefilled title before the dialogs used the draft hook.
- TEST-TT-072-19: with the removal in `useSignOut` commented out the test failed (the person's drafts remained), then passed with it back.
- The UI specs for fields, comments, markers and the count (TEST-TT-072-03 to -09, -12, -13, -17, -18) were written before the components. Honest note: tests -10 (My tasks row), -14 (delete) and -19 (sign out) were written after the code that makes them pass; -19 was then checked to fail without the code, -10 and -14 were not.

## Review fixes (after the first G4 report)
- Contrast: the faint "Continue editing" / "Discard" / "Discard draft" of the first dark screenshot were a screenshot taken mid colour-transition (the buttons' `transition-colors` is 150 ms; computed colour in dark was already `ink`). The new browser measure (`drafts-contrast.spec.ts`, transitions off, 8 presets x light and dark) still found two real defects, seen failing first: links in a draft (accent colour, 2.36 to 4.41:1) and the "not kept" notice (priority red, 1.09 to 4.28:1). Fixed: links in `ink` underlined, the notice in `ink` with an icon.
- Comment race (TEST-TT-072-20): failed first (box emptied, the text typed meanwhile lost); fixed in `CommentThread.submit`.
- Stale draft edited back to its base (unit test in `drafts-store.spec.ts`): failed first on the signature; `putDraft` now compares with the current saved text.
- Title typed back with spaces (`drafts.spec.ts`): failed first (phantom draft); `finish` discards it.
- Marker cost: `cachedDrafts` shares one parse (unit test).
- Deleting an idea clears its drafts (`drafts-new.spec.ts`): passed on arrival (the code already did it); it closes the test gap.
- Re-shot evidence: `draft-vs-saved-dark.png` (transition settled), `draft-dark-settled.png`, `draft-dark-forest.png`.

## Visual check
`draft-vs-saved-light`, `draft-vs-saved-dark`, `draft-changed-elsewhere`, `draft-new-idea` and `phone-draft` looked at by the building agent. Dark: the quiet buttons inside a draft use `ink` after a first look showed `ink-soft` too faint on the tint.

## Independent review
Self-review by the building agent; no separate reviewer agent was used.
- A refetch never touches a draft (`stale` only reads); a focused editor's text is its own state (RISK-TT-072-02, -03).
- Editors without a `draftKey` are unchanged (RISK-TT-072-06).
- Known gaps: a draft typed back to its old `base` text while stale is dropped (an edge); the lane quick add and subtask adder have no draft (scope D8); `localStorage` is plain text (RISK-TT-072-04).

## Release review (G4)
Approved by the maintainer on 2026-11-13, relayed by the main session; see log.md.
