---
title: "Risk analysis: TT-077"
summary: "Risks of TT-077: leaking data or requests from a public page, an unusable page, and a demo that drifts from the app."
type: "spec"
status: "done"
tags: ["spec", "tt-077"]
aliases: ["TT-077"]
related: []
updated: 2026-11-14
---

# Risk analysis: TT-077

_Status: G2+G3 approved 2026-11-14. Class A screen._

### RISK-TT-077-01: a public page leaks real data or contacts a third party
- **Category:** privacy
- **Hazard / threat:** A screenshot or fixture shows real names or tasks, or a font, script or image is fetched from another origin and tells it who visits.
- **Control:** REQ-TT-077-08, REQ-TT-077-09
- **Residual risk:** acceptable. Screenshots come only from the Meridian demo; a test fails on any foreign request.

### RISK-TT-077-02: the page is unusable for some visitors
- **Category:** quality
- **Hazard / threat:** Low contrast, no keyboard path, motion that cannot be stopped, or sideways scroll on a phone.
- **Control:** REQ-TT-077-03, REQ-TT-077-11, REQ-TT-077-12
- **Residual risk:** acceptable. axe and the keyboard test run in `make e2e`.

### RISK-TT-077-03: the demo drifts from the app
- **Category:** quality
- **Hazard / threat:** The site's tokens, rule wording or version no longer match the app.
- **Control:** REQ-TT-077-02, REQ-TT-077-07
- **Residual risk:** acceptable. The version is read at build time and the tokens are extracted from `theme.css` at build time; screenshots are remade by `make screenshots`.

## Privacy screen (GDPR)
- **Personal data processed:** none. No cookies, analytics or forms; demo names are invented.
- **Lawful basis / special-category condition:** N/A
- **DPIA needed or updated:** no.
