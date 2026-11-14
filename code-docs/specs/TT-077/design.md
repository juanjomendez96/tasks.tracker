---
title: "Design: TT-077"
summary: "Design of the landing page: a Vite + React app in site/, one board reducer shared by the mini board and the Claude script, tests in e2e/site on the e2e Playwright runner."
type: "spec"
status: "done"
tags: ["spec", "tt-077"]
aliases: ["TT-077"]
related: ["[[0020-the-landing-page-is-a-separate-static-package]]"]
updated: 2026-11-14
---

# Design: TT-077

_Status: G2+G3 approved 2026-11-14. ADR: [ADR-0020](../../adr/0020-the-landing-page-is-a-separate-static-package.md)._

## Approach

**Structure.** `site/` is its own package (own `package.json` and lockfile, no import from `frontend/`). `vite.config.ts` sets `base: './'` and defines `__APP_VERSION__` from `../frontend/package.json` (REQ-02). A small Vite plugin reads `frontend/src/theme.css` and emits its `:root` blocks (the base palette, `.dark`, the eight presets in light and dark) as the site's tokens, plus a `[data-swatch=id]` copy of each light block for the switcher's swatches, so the tokens cannot drift (REQ-07). The screenshots are imported from `code-docs/assets/` and served as they are, with explicit sizes, `decoding="async"` and `loading="lazy"` below the fold (no image library). The architecture diagram is an inline SVG component drawn from the containers diagram of `code-docs/architecture.md`, in the theme tokens. Fonts (Bricolage Grotesque, DM Sans, Geist, Instrument Sans: every font a preset uses) come from `@fontsource-variable` packages, only their latin files, bundled by Vite and served from the page's origin.

**Page.** One page, sections in the order of the ticket. Visual direction: the app's own "soft studio" palette (sage ground, pine ink, coral for action, plum for anything Claude touches), set like a workshop sheet and not a SaaS template: four faint lane lines behind the hero echo a board. Headlines in Bricolage Grotesque, text in DM Sans (the active preset's fonts when changed). The memorable element is the hero: the real board screenshot as a light/dark comparison with a draggable, keyboard-operable divider. The tour alternates image and text. The only automatic motion is a one-time hero reveal, off under reduced motion; the Claude script never starts by itself.

**Demo state, one source of truth.** `board.ts` holds the pure reducer `reduce(board, action)` (actions `create`, `move`, `comment`, `setOutput`, `toggleSubtask`) returning `{board, refused?: string}`; `move` enforces the one rule, "a card enters Done only with an output" (wording like the app's "Can't move MER-011 to Done: add an output"). `script.ts` is a list of steps `{tool, args}` and `actionFor(tool, args)` turns a step into the reducer's action, so the terminal text and the board change come from the same data. `demo.ts` combines the board, the terminal lines and the script cursor in one pure reducer (`user` action, `step`, `restart`) that React uses with `useReducer`. User drags and the "Move to" menu dispatch `user` actions; Play steps on a timer (900 ms); Pause stops it; Step runs one; Restart resets board, lines and cursor. dnd-kit (`PointerSensor` with a 6 px distance, `TouchSensor` with a 250 ms hold, as the app) moves cards by mouse and touch; the keyboard path is each card's title button (opens the task view) and its "Move to" select, with a polite live region announcing every move, refusal and script step. The task view is a native `<dialog>` (focus trap, Escape and focus return for free).

**Themes.** The switcher sets `data-preset` and the `dark` class on `<html>` (the app's own mechanism, so the extracted blocks apply as they are) and keeps both in guarded `localStorage`; an inline script in `index.html` applies them before paint; System follows `matchMedia`.

**Privacy.** No external URL is in `site/src` or `index.html` apart from `<a href>` links to the repository. Playwright records requests and cookies.

**Tests and wiring.** All the site's tests live in `e2e/site/` and run on the e2e package's Playwright runner (no second runner):
- Pure tests (reducer, script, theme and contrast data, privacy greps of the built files) are plain Playwright tests without a `page`.
- Browser tests (page, demo, Claude script, themes, privacy, sub-path, phone, accessibility with `@axe-core/playwright` added to `e2e/package.json`) use `evidence()` from `e2e/helpers.ts`.
- `e2e/playwright.site.config.ts` has no global setup and needs no app stack. Its `webServer` builds `site/` and runs `site/scripts/serve.mjs`, which serves `dist/` at `/` and at `/some/sub/path/` (REQ-10). `make site-preview` runs the same server on a free port. The app's `playwright.config.ts` has `testDir: ./tests`, so it never sees `e2e/site`.
- Makefile: `make e2e` runs the app suite and then `make site-e2e`; `make e2e-install` also runs `npm ci` in `site/`; `make typecheck` also typechecks `site/`; `e2e/tsconfig.json` covers `e2e/site`. `make unit` and `scripts/pre_push.py` are unchanged; the hook runs the site's tests through `make e2e`.

## Decisions
| Decision | Rationale | Rejected alternatives |
|---|---|---|
| Separate package `site/` with own deps (ADR-0020) | D3; the app can change without breaking the site. | A workspace with `frontend/`: couples the two builds. |
| Tokens extracted from `theme.css` at build time | The site cannot drift from the app. | Copying the values: a second copy to keep in step. |
| One reducer for user and script | The terminal and the board cannot drift apart. | Two code paths, a script that only animates. |
| dnd-kit for mouse and touch; the title button and "Move to" select for the keyboard | Same sensors as the app; a select is the unmistakable keyboard and screen-reader path inside a draggable card. | dnd-kit `KeyboardSensor`: arrow steps by pixel are poor across columns. Native HTML5 drag: no touch. |
| Site tests in `e2e/site` on the e2e runner | One runner, the hook and `make check` already run `make e2e`; `evidence()` reaches `make evidence`. | Vitest in `site/`: a second runner and more dependencies. |
| Hand-drawn SVG for the architecture diagram | Follows the theme, no extra request. | Rendering the Graphviz block: fixed colours, no dark mode. |
| PNGs as they are (80 to 155 KB each) | No native dependency; lazy loading covers the weight. | `sharp` WebP: a native build dependency. Revisit only if Lighthouse needs it. |

## Software items and interfaces
| Item | Change | Requirements |
|---|---|---|
| `site/` (new) | The app, its reducer, script, themes | REQ-TT-077-01..13 |
| `e2e/site/`, `e2e/playwright.site.config.ts` (new) | The site's tests | REQ-TT-077-01..14 |
| `Makefile`, `e2e/package.json`, `e2e/tsconfig.json` | Targets, axe, typecheck | REQ-TT-077-14 |
| `CLAUDE.md`, `code-docs/features/landing-page.md`, ADR-0020 | Docs | all |

## SOUP changes
New npm packages with exact pins and a lockfile in `site/` (build and bundled front end; no server, no data), versions matching the app where it has the package: `vite` 8.3.x, `@vitejs/plugin-react` 6.x, `react` and `react-dom` 19.3.1, `typescript` 7.0.2, `@dnd-kit/core` 6.3.1, and `@fontsource-variable/bricolage-grotesque`, `dm-sans`, `geist` and `instrument-sans`. In `e2e/package.json` (dev only): `@axe-core/playwright`.
