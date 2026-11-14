---
title: "ADR-0020: The landing page is a separate static package in site/"
summary: "The landing page is its own Vite package with relative paths and no outside requests; its tests live in e2e/site; hosting is decided later."
type: "adr"
status: "Accepted"
tags: ["adr", "decision"]
aliases: ["ADR-0020", "TT-077"]
related: ["[[sdlc]]"]
updated: 2026-11-14
---

# ADR-0020: The landing page is a separate static package in site/

- **Status:** Accepted
- **Date:** 2026-11-14
- **Change:** TT-077
- **Requirements:** REQ-TT-077-08, REQ-TT-077-10, REQ-TT-077-14
- **Risks:** RISK-TT-077-01, RISK-TT-077-03
- **Software items:** Landing page (class A)
- **Supersedes:** N/A

_Once Accepted, never edit this file except to set the status to `Superseded by ADR-NNNN` or `Deprecated`;
record a changed decision in a new ADR._

## Context
Tasks Tracker needs a public landing page that can be hosted as static files (GitHub Pages) without the API,
the database or Docker. Where it will be hosted, and when, is not decided (D1, D2 of TT-077).

## Decision
- **A separate package.** `site/` is a Vite + React + TypeScript package with its own `package.json` and
  lockfile, not a route of `frontend/`. The app and the page change at different speeds, the page must build
  without the app's dependencies, and the page's demo widgets are hand-built, so the app can change without
  breaking it. The only shared inputs are read at build time: `frontend/src/theme.css` (the tokens),
  `frontend/package.json` (the version) and the screenshots in `code-docs/assets/`.
- **Relative paths.** Vite `base: './'`, so the same build works at a domain root and under a sub-path such as
  a `github.io` project page, without rebuilding.
- **No outside requests.** No CDN, analytics, cookies or third-party fonts; every font a theme preset uses is
  self-hosted. A test records every request.
- **Tests in `e2e/site`.** They run on the existing e2e Playwright runner with their own config that needs no
  app stack, started by `make e2e` (so the pre-push hook and `make check` run them) and alone with
  `make site-e2e`. No second test runner.
- **Hosting deferred.** This change adds no Pages setup, workflow, publish target or repository change.

## Consequences
- A second `package.json` and lockfile to keep current; `make e2e-install` installs it.
- The Open Graph image URL is relative until the address is known; setting an absolute one is part of the
  publishing decision.
- The page's tokens follow the app automatically, but its copy and screenshots do not: screenshots are remade
  with `make screenshots`.
