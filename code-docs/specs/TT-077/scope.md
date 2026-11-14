---
title: "Scope: TT-077 a landing page for GitHub Pages"
summary: "Change type: new tooling and docs (fix:, patch). Ticket: TT-077. Status: G1 approved by the maintainer (task description and decisions D1 to D7, 2026-11-14)."
type: "spec"
status: "done"
tags: ["spec", "tt-077"]
aliases: ["TT-077"]
related: []
updated: 2026-11-14
---

# Scope: TT-077 a landing page for GitHub Pages

_Change type: `fix:` (patch), as the maintainer asked. Ticket: TT-077. Status: G1 approved by the maintainer (task description and decisions D1 to D7, 2026-11-14)._

## Goal
A static, interactive landing page in `site/` that shows what Tasks Tracker is and lets a visitor try its main ideas in the browser (a mini board, a scripted "Claude at work" session, a theme switcher). It builds with `make site` and previews with `make site-preview`. It works at any address, so it can later be hosted on GitHub Pages.

## In scope
- `site/`: a Vite + React + TypeScript app with its own `package.json`, unit tests (Vitest) and Playwright tests.
- Sections: hero, what it is, how it works (the demo), feature tour, architecture at a glance, quick start, footer with the version.
- `make site`, `make site-preview`; site tests joined to `make unit` and `make e2e`.
- `code-docs/features/landing-page.md` and CLAUDE.md lines for `site/`.

## Out of scope
- Creating a repository, enabling Pages, a publish workflow or a deploy target (D1, D2); changing the repository's visibility; changing the pre-push hook.
- A live hosted instance of the app (D4); a README link (waits until the site is published); other languages (D6).
- Importing the app's code into the site (D3). Analytics, cookies, any third-party request.

## Affected software items
| Item | Safety class | How it is affected |
|---|---|---|
| Landing page (`site/`, new) | A | New static site; no server, no data. |
| Developer tooling (`Makefile`) | A | Two targets, and the unit and e2e targets also run the site's tests. |

## Regulatory impact screen
All six questions (patient safety, personal data, auth/network exposure/logging, GxP records, SOUP, user-facing labeling): no. The page is static, collects nothing, and shows only the invented demo project "Meridian". Third-party packages are build-time or bundled front-end libraries (see design.md).

## Safety impact
None.
