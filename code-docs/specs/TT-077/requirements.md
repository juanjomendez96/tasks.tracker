---
title: "Requirements: TT-077"
summary: "Requirements of TT-077: a static, private, accessible, portable landing page with a mini board, a scripted Claude session and a theme switcher."
type: "spec"
status: "done"
tags: ["spec", "tt-077"]
aliases: ["TT-077"]
related: []
updated: 2026-11-14
---

# Requirements: TT-077

_EARS wording. Status: G2+G3 approved 2026-11-14. Total: 14 requirements._

### REQ-TT-077-01: the page shows the product
- **Statement:** The page shall show, in order, a hero (logo, name, tagline, View on GitHub and Quick start links, the board screenshot in light and dark), what it is, the demo, the feature tour (Home, ideas into tasks, task dialog, roadmap, analytics, canvas, Claude sessions, phones, each with a screenshot, two or three lines and a link to its guide in `code-docs/features/`), the architecture diagram, the quick start and a footer with the MIT license, the repository, the docs and the version.
- **Type:** functional
- **Source:** ticket, Sections
- **Acceptance criteria:**
  - Each section has a landmark or heading the test finds by role; each tour item has an image and a link.

### REQ-TT-077-02: the footer states the release
- **Statement:** The build shall read the version from `frontend/package.json`, and the footer shall show it.
- **Type:** functional
- **Source:** D7
- **Acceptance criteria:** The footer text equals `v` plus the `version` of `frontend/package.json`.

### REQ-TT-077-03: cards move on the mini board
- **Statement:** WHEN a visitor drags a card, by mouse, touch or keyboard, to another column of the mini board (Backlog, In Progress, Review, Done), the board shall place it there and announce the move to assistive technology.
- **Type:** functional
- **Source:** ticket, Mini board
- **Acceptance criteria:** A reducer unit test moves a card; Playwright moves one by pointer and one by keyboard only; a live region names the card and column.

### REQ-TT-077-04: a refused move says why
- **Statement:** IF a move breaks the board's one column rule, THEN the board shall leave the card where it is and show the rule's reason, in the app's wording.
- **Type:** functional
- **Source:** ticket, Mini board
- **Acceptance criteria:** The reducer returns the reason and an unchanged board; the refusal is visible and in the live region.

### REQ-TT-077-05: a card opens a small task view
- **Statement:** WHEN a visitor opens a card, the page shall show its title, description, subtasks and a comment, and a visitor may add a comment that stays only until the page reloads.
- **Type:** functional
- **Source:** ticket, Mini board
- **Acceptance criteria:** The dialog traps and returns focus, closes with Escape; reload restores the initial board.

### REQ-TT-077-06: the Claude script drives the same board
- **Statement:** WHEN a visitor presses Play, the session shall run its steps (`create_task`, `move_task`, `add_comment`, `update_task` with an output), each printing its MCP call in the terminal and applying the matching change to the mini board; Pause, Step and Restart shall work at any point.
- **Type:** functional
- **Source:** ticket, Claude at work
- **Acceptance criteria:** A unit test replays every step through the board reducer: the step's tool name matches its action and the end state is the expected one. Playwright checks Play, Pause, Step and Restart and that the terminal and board agree after each.

### REQ-TT-077-07: themes from the app's tokens
- **Statement:** The theme switcher shall offer the app's eight presets and Light, Dark and System, use the same colour tokens as `frontend/src/theme.css`, and remember the choice only in guarded `localStorage`.
- **Type:** functional
- **Source:** ticket, Theme switcher
- **Acceptance criteria:** The site's tokens are extracted from `theme.css` at build time; a test compares its preset ids with `theme.css` and every font a preset uses is self-hosted; Playwright switches preset and mode.

### REQ-TT-077-08: no outside request, no tracking
- **Statement:** The page shall make no request to any other origin than its own, set no cookie and run no analytics, and its fonts shall be served from the page's own origin.
- **Type:** security
- **Source:** ticket, Private by design
- **Acceptance criteria:** Playwright records every request and cookie across a full visit and a Play run: all same origin, no cookies.

### REQ-TT-077-09: only demo data
- **Statement:** The page shall contain only invented demo content, the project "Meridian" and its screenshots from `make screenshots`.
- **Type:** security
- **Source:** ticket, Private by design
- **Acceptance criteria:** Images come from `code-docs/assets/` only; the demo data is a fixture in the repository.

### REQ-TT-077-10: it works at any address
- **Statement:** Every asset and link path in the built site shall be relative, so the same build works at the root and under a sub-path.
- **Type:** functional
- **Source:** ticket, Portable
- **Acceptance criteria:** Playwright serves `dist/` under `/some/sub/path/` and checks that the page renders, the demo works and every image, script, style and font returns 200; every internal link resolves.

### REQ-TT-077-11: accessible
- **Statement:** The page shall meet WCAG AA contrast in every preset, light and dark, have visible focus, a full keyboard path through the demo, and no sideways scroll at 375 px.
- **Type:** quality
- **Source:** ticket, Accessible; Responsive
- **Acceptance criteria:** axe-core reports no serious or critical violation in light and dark; a test checks the text/background pairs of every preset at 4.5:1; Playwright checks `scrollWidth` at 375 px.

### REQ-TT-077-12: reduced motion
- **Statement:** WHILE the visitor prefers reduced motion, the page shall run no animation or transition and the Claude script shall not start by itself.
- **Type:** quality
- **Source:** ticket, Accessible
- **Acceptance criteria:** With `reducedMotion: "reduce"`, no running animations (`document.getAnimations()` is empty) and Play still works on demand.

### REQ-TT-077-13: shareable and light
- **Statement:** The page shall carry a title, description, Open Graph tags and image, and favicon; images shall carry explicit sizes and load lazily below the fold, and the built site shall stay small.
- **Type:** quality
- **Source:** ticket, Fast; Shareable
- **Acceptance criteria:** Playwright reads the meta tags; the build prints the size of `dist/` and a test fails above 4 MB; every image has `width`, `height` and `decoding="async"`, and those below the fold `loading="lazy"`.

### REQ-TT-077-14: commands and test wiring
- **Statement:** `make site` shall build into `site/dist/` (ignored by git), `make site-preview` shall serve it on a free port, and the site's tests (unit-style and browser, one Playwright runner) shall run in `make e2e` and `make site-e2e`, so the pre-push hook and `make check` run them.
- **Type:** functional
- **Source:** ticket, Commands; Tests
- **Acceptance criteria:** `make e2e` output lists the site's tests; `git check-ignore site/dist` succeeds.
