---
title: "Risk analysis: TT-062"
summary: "Risk of TT-062: The icon is not served in production; The copies drift from the source."
type: "spec"
status: "done"
tags: ["spec", "tt-062"]
aliases: ["TT-062"]
related: []
updated: 2026-11-07
---

# Risk analysis: TT-062

_Status: G2 approved by the main session on the maintainer's behalf (delegation, 2026-11-07). Class A screen._

### RISK-TT-062-01: The icon is not served in production
- **Category:** usability
- **Hazard / threat:** the files exist in the repo but the prod image or the dev container does not serve them.
- **Sequence of events:** `public/` not copied, or the SPA fallback answers `index.html` for `/favicon.svg`.
- **Harm:** a blank tab icon, or HTML served as an image.
- **Severity:** minor  **Probability:** low  **Risk before mitigation:** acceptable
- **Control:** REQ-TT-062-01 (checked on the dev stack by Playwright and on the prod image by hand, see verification.md)
- **Residual risk:** acceptable.

### RISK-TT-062-02: The copies drift from the source
- **Category:** usability
- **Hazard / threat:** `favicon.svg` changes but the ICO and PNG are not regenerated.
- **Sequence of events:** a later edit to the SVG only.
- **Harm:** different icons in different browsers.
- **Severity:** minor  **Probability:** low  **Risk before mitigation:** acceptable
- **Control:** REQ-TT-062-04 (one script makes both copies from the SVG; the unit test checks their sizes)
- **Residual risk:** acceptable.
