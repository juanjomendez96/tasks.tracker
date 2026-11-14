---
title: "Requirements: TT-062"
summary: "Requirements of TT-062: The page declares its icons and they are served; The favicon is legible small, on light and dark tabs; The sidebar shows the logo in the theme's colours and 1 more."
type: "spec"
status: "done"
tags: ["spec", "tt-062"]
aliases: ["TT-062"]
related: []
updated: 2026-11-07
---

# Requirements: TT-062

_EARS wording. Status: G2 approved by the main session on the maintainer's behalf (delegation, 2026-11-07). Total: 4 requirements._

### REQ-TT-062-01: The page declares its icons and they are served
- **Statement:** Every page shall declare an SVG icon (`/favicon.svg`), an alternate ICO icon (`/favicon.ico`) and an Apple touch icon (`/apple-touch-icon.png`), and the dev server and the production build shall serve each with HTTP 200 and an image type.
- **Type:** functional
- **Source:** ticket "Files"
- **Acceptance criteria:** the three links are in the page; each URL answers 200 with an image content type.

### REQ-TT-062-02: The favicon is legible small, on light and dark tabs
- **Statement:** The favicon shall use fixed colours and simple shapes without text, so it is recognisable at 16, 32 and 180 px on light and dark backgrounds.
- **Type:** usability
- **Source:** ticket "The logo"; D1, D2
- **Acceptance criteria:** an evidence image shows every size on light and dark backgrounds, looked at by the building agent.

### REQ-TT-062-03: The sidebar shows the logo in the theme's colours
- **Statement:** The sidebar (open and rail) and the sign-in card shall show the app logo drawn inline with the theme's accent tokens, in place of the generic glyph.
- **Type:** functional
- **Source:** ticket "Component"; D3
- **Acceptance criteria:** the sidebar's logo is visible and its square is filled with the current `--accent`.

### REQ-TT-062-04: The copies hold the sizes browsers ask for
- **Statement:** `favicon.ico` shall hold 16, 32 and 48 px images and `apple-touch-icon.png` shall be 180 px, made from `favicon.svg`.
- **Type:** functional
- **Source:** ticket "Generated copies"; D4
- **Acceptance criteria:** the unit test reads the ICO directory and the PNG headers.
