---
title: "Risk analysis: TT-051"
summary: "Risk of TT-051: A change's screenshot is left out; Screenshots of another commit or of unrelated tests are.."
type: "spec"
status: "done"
tags: ["spec", "tt-051"]
aliases: ["TT-051"]
related: []
updated: 2026-11-07
---

# Risk analysis: TT-051

_Status: G2 approved by the main session on the maintainer's behalf (delegation, 2026-11-07). Class A screen._

### RISK-TT-051-01: A change's screenshot is left out
- **Category:** verification
- **Hazard / threat:** A UI change shown only by a test in an unchanged spec file, or a screenshot named in a helper, is not posted.
- **Control:** REQ-TT-051-02 (post a hand-picked folder with `--dir`); the definition of done already asks for a test per UI change, which changes a spec file.
- **Residual risk:** acceptable.

### RISK-TT-051-02: Screenshots of another commit or of unrelated tests are posted
- **Category:** verification
- **Hazard / threat:** The PR's evidence shows pictures that are not this change's, as in PR #39.
- **Control:** REQ-TT-051-01 (fresh AND named by a changed spec)
- **Residual risk:** acceptable.

## Privacy screen (GDPR)
- **Personal data processed:** none.
- **Lawful basis / special-category condition:** N/A
- **DPIA needed or updated:** no.
