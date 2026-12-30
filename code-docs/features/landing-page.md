---
title: "Landing page"
summary: "A static, interactive page in site/ that shows what Tasks Tracker is: a mini board, a scripted Claude session, the app's themes, a feature tour and a quick start, built with make site and published on GitHub Pages with stable releases."
type: "feature"
tags: ["feature", "site", "docs"]
aliases: ["TT-077", "ADR-0020", "site"]
related: ["[[features/running-the-stack]]", "[[features/customisation]]", "[[features/column-rules]]", "[[0020-the-landing-page-is-a-separate-static-package]]", "[[0021-publish-the-landing-page-with-stable-releases]]"]
source: ["site/package.json", "site/vite.config.ts", "site/src/board.ts", "site/src/script.ts", "site/src/demo.ts", "site/src/tokens.ts", "site/scripts/serve.mjs", "e2e/playwright.site.config.ts", ".github/workflows/pages.yml"]
updated: 2026-12-30
---

# Landing page

## What it does

A one-page website for people who have not run the app. It explains what Tasks Tracker is, lets a visitor try
its main ideas in the browser, and tells them how to start it. Visit the [interactive landing page](https://juanjomendez96.github.io/tasks.tracker/).

From top to bottom:

- **Hero.** The logo, the tagline, **View on GitHub** and **Quick start**, and the real board screenshot in
  light and dark with a divider you drag (or move with the arrow keys).
- **What it is.** Projects, boards and tasks, ideas, Claude through MCP, live updates and session logs.
- **How it works.** The interactive part:
  - **Mini board.** Backlog, In Progress, Review and Done. Drag a card with the mouse or by touch, or use the
    "Move to" menu on the card (the keyboard path). **Done** accepts only a card that has an output, and a
    refused move says why, in the app's words ("Can't move MER-011 to Done: add an output"). A card opens a
    small task view with its description, subtasks and comments; a comment you add stays until you reload.
  - **Claude at work.** A terminal of MCP calls (`create_task`, `move_task`, `add_comment`, `update_task`)
    with **Play**, **Pause**, **Step** and **Restart**. Each call changes the same board, including one move
    that the rule refuses. Nothing starts by itself.
  - **Theme switcher.** The app's eight presets and Light, Dark or System.
- **Feature tour.** Home, ideas into tasks, the task dialog, roadmap, analytics, canvas, Claude sessions and
  phones, each with a screenshot and a link to its guide.
- **Architecture, Quick start and footer.** The containers diagram, `make up` and the Claude Code commands with
  copy buttons, and the MIT license, repository, documentation and the release the page describes.

Each step of the session is announced once to a screen reader (the notice under the board; the terminal log is a transcript, not a live region).

Everything runs in the browser. There is no request to another site, no analytics and no cookie, the fonts are
served from the page's own address, and the screenshots show only the invented demo project "Meridian".

Build and look at it:

```sh
make site           # builds site/dist (relative paths: works at any address)
make site-preview   # serves it on a free port, also under /some/sub/path/
make site-e2e       # its tests alone; make e2e runs them after the app's tests
```

## Publishing a release

Follow the [manual release steps](running-the-stack.md#manual-releases), including local checks. A published stable release from v1.0.0 onward triggers **Publish landing page** in GitHub Actions. The release tag must point to a commit on the default branch and match `frontend/package.json`. The workflow runs `make site` and deploys the contents of `site/dist/` to the default project URL.

For initial setup, select **GitHub Actions** as the source in **Settings → Pages**. In **Settings → Environments → github-pages**, select **Selected branches and tags** and allow tags matching `v*`. The workflow also validates the tag's stable version format. See [ADR-0021](../adr/0021-publish-the-landing-page-with-stable-releases.md).

To republish the current release, open **Actions → Publish landing page**, choose its run and select **Re-run all jobs**. Verify the deployment at the project URL in a signed-out desktop and mobile browser. Check the footer version, images, fonts, links and the interactive demo.

## How it works

- **A separate package** ([ADR-0020](../adr/0020-the-landing-page-is-a-separate-static-package.md)). `site/` is a
  Vite + React + TypeScript app with its own `package.json` and lockfile; it imports nothing from `frontend/`.
  Three inputs are read at build time: `frontend/src/theme.css` (the colour tokens), `frontend/package.json`
  (the version in the footer) and the screenshots in `code-docs/assets/` (remade by `make screenshots`).
- **The app's tokens.** `vite.config.ts` takes the `:root` blocks of `theme.css` as they are
  (`src/tokens.ts`), so every preset and both modes follow the app. The switcher sets `data-preset` and the
  `dark` class on `<html>`, as the app does, and remembers the choice in guarded `localStorage`. Every font a
  preset names (Bricolage Grotesque, DM Sans, Geist, Instrument Sans) is self-hosted from `@fontsource-variable`.
- **One board for the visitor and for Claude.** `src/board.ts` is a pure reducer (`create`, `move`,
  `comment`, `setOutput`, `toggleSubtask`) that also holds the one column rule. `src/script.ts` lists the steps
  as a tool and its arguments, and `actionFor` turns a step into a reducer action, so the terminal text and
  the board change come from the same data. `src/demo.ts` keeps the board, the terminal lines and the script's
  place in one reducer. The board is dnd-kit; the task view is a native `<dialog>`.
- **Relative paths.** `base: './'`, so the same build works at a domain root or under a sub-path.
  `site/scripts/serve.mjs` serves `dist/` at `/` and at `/some/sub/path/`, with gzip, and is what the tests and
  `make site-preview` use.
- **Tests.** They live in `e2e/site/` on the app's Playwright runner, with their own
  `e2e/playwright.site.config.ts`: no app stack and no sign-in, the web server builds and serves the site.
  Reducer, script, theme and contrast checks are plain tests without a page; the rest drive the built site
  (the demo, the script, themes, privacy, sub-path, phone, axe in every preset and mode, reduced motion).
  They take the screenshots for `make evidence`.
- **Social preview.** The metadata points to the built hero image at the canonical Pages URL. The page itself uses relative asset URLs.

## Source and tests

Source:

- [Pages workflow](../../.github/workflows/pages.yml)
- [`site/vite.config.ts`](../../site/vite.config.ts)
- [`site/src/board.ts`](../../site/src/board.ts)
- [`site/src/script.ts`](../../site/src/script.ts)
- [`site/src/demo.ts`](../../site/src/demo.ts)
- [`site/src/tokens.ts`](../../site/src/tokens.ts)
- [`site/scripts/serve.mjs`](../../site/scripts/serve.mjs)
- [`e2e/playwright.site.config.ts`](../../e2e/playwright.site.config.ts)

Tests:

- [`e2e/site/tests/board.spec.ts`](../../e2e/site/tests/board.spec.ts)
- [`e2e/site/tests/script.spec.ts`](../../e2e/site/tests/script.spec.ts)
- [`e2e/site/tests/themes.spec.ts`](../../e2e/site/tests/themes.spec.ts)
- [`e2e/site/tests/demo.spec.ts`](../../e2e/site/tests/demo.spec.ts)
- [`e2e/site/tests/claude.spec.ts`](../../e2e/site/tests/claude.spec.ts)
- [`e2e/site/tests/page.spec.ts`](../../e2e/site/tests/page.spec.ts)
- [`e2e/site/tests/privacy.spec.ts`](../../e2e/site/tests/privacy.spec.ts)
- [`e2e/site/tests/subpath.spec.ts`](../../e2e/site/tests/subpath.spec.ts)
- [`e2e/site/tests/a11y.spec.ts`](../../e2e/site/tests/a11y.spec.ts)
- [`e2e/site/tests/phone.spec.ts`](../../e2e/site/tests/phone.spec.ts)

See also: [running-the-stack](running-the-stack.md), [column-rules](column-rules.md), [customisation](customisation.md).
