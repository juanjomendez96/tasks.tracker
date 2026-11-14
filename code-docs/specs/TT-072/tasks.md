---
title: "Tasks: TT-072"
summary: "The ordered build tasks of TT-072, each with its requirements and tests."
type: "spec"
status: "done"
tags: ["spec", "tt-072"]
aliases: ["TT-072"]
related: []
updated: 2026-11-13
---

# Tasks: TT-072

_Ordered; one commit per task (`fix(TT-072): ...`). Status: G3 approved by the main session on the maintainer's behalf (2026-11-13)._

| # | Task | Requirements | Tests | Status |
|---|---|---|---|---|
| 1 | Draft store `lib/drafts.ts`, test first (a node-only Playwright spec with a fake `localStorage`) | REQ-TT-072-01, -02, -14 | TEST-TT-072-01, -02 | done |
| 2 | Draft style tokens and contrast test (`theme.css` class, `tests/test_draft_contrast.py`) | REQ-TT-072-05, -15, -17 | TEST-TT-072-15 | done |
| 3 | `useDraft`, `DraftParts.tsx`, `InlineText`/`InlineMarkdown` with `draftKey`; task and idea dialogs; restore, save, discard, changed elsewhere, storage refused, other tabs, count chip | REQ-TT-072-03 to -09, -12, -13, -18, -20 | TEST-TT-072-03 to -09, -12, -13, -18 | done |
| 4 | Comment box draft | REQ-TT-072-03, -06 | TEST-TT-072-03 | done |
| 5 | Markers on cards and rows; delete clears drafts | REQ-TT-072-10, -14 | TEST-TT-072-10, -14 | done |
| 6 | New idea and New personal task drafts; Sign out deletes drafts | REQ-TT-072-11, -19 | TEST-TT-072-11, -19 | done |
| 7 | Phone and reduced-motion checks, evidence (light and dark), CLAUDE.md, README, `make check`, verification, matrix | REQ-TT-072-16, -17, all | TEST-TT-072-16, -17 | done |

## Test plan
| Test | Where | Verifies |
|---|---|---|
| TEST-TT-072-01, -02 | `e2e/tests/drafts-store.spec.ts` (no browser) | REQ-TT-072-01, -02 |
| TEST-TT-072-03 to -09, -12, -13, -18 | `e2e/tests/drafts.spec.ts` | REQ-TT-072-03 to -09, -12, -13, -18 |
| TEST-TT-072-10, -14 | `e2e/tests/drafts-markers.spec.ts` | REQ-TT-072-10, -14 |
| TEST-TT-072-11, -19 | `e2e/tests/drafts-new.spec.ts` | REQ-TT-072-11, -19 |
| TEST-TT-072-15 | `tests/test_draft_contrast.py`, `e2e/tests/drafts-contrast.spec.ts` | REQ-TT-072-15 |
| TEST-TT-072-20 | `e2e/tests/drafts.spec.ts` | REQ-TT-072-20 |
| TEST-TT-072-16 | `e2e/tests/phone/drafts.spec.ts` | REQ-TT-072-16 |
| TEST-TT-072-17 | `e2e/tests/drafts.spec.ts` (reduced motion) | REQ-TT-072-17 |
