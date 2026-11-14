---
title: "Verification: TT-077"
summary: "Which test verified which requirement of TT-077, with commit, date and result."
type: "spec"
status: "done"
tags: ["spec", "tt-077"]
aliases: ["TT-077"]
related: []
updated: 2026-11-14
---

# Verification: TT-077

_One row per test run that counts as evidence. Result is `pass` or `fail`. Record the commit the run was made on._

Red first (2026-11-14): the page-less tests (`board`, `script`, `themes`) failed with "Cannot find module site/src/..." before any site code existed; the page specs could not run (the web server's build had nothing to build).

Site suite (2026-11-14): `make site-e2e`, 99 tests (desktop 92, phone 7), all pass; the app suite in `make e2e` 315 pass; Python unit tests `python3 -m unittest discover -s tests`, 166 OK. Lighthouse 12 once against `make site-preview` (mobile simulation): performance 0.91, accessibility 1.00, best practices 1.00, SEO 1.00 (the host's static server gzips like a real host; the first run without compression scored 0.77).

| Test | Requirement | Command | Commit | Date | Result |
|---|---|---|---|---|---|
| TEST-TT-077-01 | REQ-TT-077-01 | `make site-e2e` (page.spec.ts) | WIP | 2026-11-14 | pass |
| TEST-TT-077-02 | REQ-TT-077-02 | `make site-e2e` (page.spec.ts) | WIP | 2026-11-14 | pass |
| TEST-TT-077-03 | REQ-TT-077-03 | `make site-e2e` (board.spec.ts, demo.spec.ts) | WIP | 2026-11-14 | pass |
| TEST-TT-077-04 | REQ-TT-077-04 | `make site-e2e` (board.spec.ts, demo.spec.ts) | WIP | 2026-11-14 | pass |
| TEST-TT-077-05 | REQ-TT-077-05 | `make site-e2e` (board.spec.ts, demo.spec.ts) | WIP | 2026-11-14 | pass |
| TEST-TT-077-06 | REQ-TT-077-06 | `make site-e2e` (script.spec.ts, claude.spec.ts) | WIP | 2026-11-14 | pass |
| TEST-TT-077-07 | REQ-TT-077-07 | `make site-e2e` (themes.spec.ts, page.spec.ts) | WIP | 2026-11-14 | pass |
| TEST-TT-077-08 | REQ-TT-077-08 | `make site-e2e` (privacy.spec.ts) | WIP | 2026-11-14 | pass |
| TEST-TT-077-09 | REQ-TT-077-09 | `make site-e2e` (privacy.spec.ts) | WIP | 2026-11-14 | pass |
| TEST-TT-077-10 | REQ-TT-077-10 | `make site-e2e` (subpath.spec.ts) | WIP | 2026-11-14 | pass |
| TEST-TT-077-11 | REQ-TT-077-11 | `make site-e2e` (a11y.spec.ts, themes.spec.ts, phone.spec.ts) | WIP | 2026-11-14 | pass |
| TEST-TT-077-12 | REQ-TT-077-12 | `make site-e2e` (a11y.spec.ts) | WIP | 2026-11-14 | pass |
| TEST-TT-077-13 | REQ-TT-077-13 | `make site-e2e` (page.spec.ts) | WIP | 2026-11-14 | pass |
| TEST-TT-077-14 | REQ-TT-077-14 | `make site-e2e` (page.spec.ts), `make e2e` | WIP | 2026-11-14 | pass |

## Independent review
Reviewer pass (sonnet, read only; accessibility, privacy, correctness). Findings and decisions:
- Focus was lost after a "Move to" change (the card re-mounts in the new lane): fixed, focus returns to the card's select; the keyboard test now asserts it.
- The Done rule could not be met for three of the five cards: fixed, the task view has a "Set an output" form; a test sets an output and then moves the card to Done.
- Feedback inside the modal task view was not announced: fixed, the view has its own status line (also for an empty comment).
- Doubled announcements: dnd-kit's own announcements are silenced (the notice says it). Not changed: the notice and the terminal log both speak during Play (the log is the transcript, the notice the board message).
- Touch targets under 44 px (card title, subtask rows): fixed on phones; the phone test covers titles, Close and subtask rows.
- Weak tests: the focus-ring check now reads the outline only; the reduced-motion test compares a button's transition with and without the preference. Not changed: no 3:1 check for the accent (it is used for shadows and the logo, never for text) and axe is not run with the theme panel open (the panel is plain labelled radios).
- Serve script: a malformed URL no longer crashes it, the path check uses `dist` plus the separator, a read error ends the response.
- `og:image` is relative: known, noted in the feature page; an absolute address is part of the publishing decision (D1, D2).
- G4 round (main session): one announcement per step (the terminal log is `aria-live="off"`, the board notice is the announcer; a test counts the live regions that change on each step); control edges and the focus ring at 3:1 in every preset and mode (select and switcher borders use the soft ink; a computed test over 16 looks); the hero picture stays inside the content at 1280 and 1440 px; a compact "Move to…" select (44 px on touch); the terminal fades its top edge.
- The fixed test port is overridable with `SITE_PORT` for two worktrees at once.
