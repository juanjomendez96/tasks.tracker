---
title: "Risk analysis: TT-040"
summary: "Risk of TT-040: A theme makes text unreadable; Someone changes another person's preferences; A bad value breaks the page for that person and 1 more."
type: "spec"
status: "done"
tags: ["spec", "tt-040"]
aliases: ["TT-040"]
related: []
updated: 2026-11-07
---

# Risk analysis: TT-040

_Status: approved at G2+G3 (see log.md). Class A screen._

### RISK-TT-040-01: A theme makes text unreadable
- **Category:** accessibility
- **Hazard / threat:** A new preset (or its dark mode) has ink too close to its backgrounds, or leaves a token undefined so the studio value leaks into the wrong mode.
- **Harm:** Someone cannot read their board.
- **Severity:** moderate  **Probability:** low  **Risk before mitigation:** acceptable
- **Control:** REQ-TT-040-04 (full token set per preset × mode, contrast test on every one)
- **Residual risk:** acceptable. Project accent and priority colours are not part of the test (they come from the project); the evidence screenshots were looked at.

### RISK-TT-040-02: Someone changes another person's preferences
- **Category:** security
- **Hazard / threat:** The route takes a user id, or works without a sign-in.
- **Harm:** Low (a display preference), but it would be an authorization hole.
- **Severity:** minor  **Probability:** low  **Risk before mitigation:** acceptable
- **Control:** REQ-TT-040-05 (own account only: no id in the path, the principal decides), REQ-TT-040-07 (login required, in the route check)
- **Residual risk:** acceptable.

### RISK-TT-040-03: A bad value breaks the page for that person
- **Category:** data integrity
- **Hazard / threat:** An unknown preset or mode is saved (by a script, or an old cache) and the page has no tokens for it.
- **Harm:** Unstyled colours on every device of that person.
- **Severity:** minor  **Probability:** low  **Risk before mitigation:** acceptable
- **Control:** REQ-TT-040-06 (server refuses unknown values and keys), REQ-TT-040-08 (the cache is read through the same known list and falls back to the default)
- **Residual risk:** acceptable.

### RISK-TT-040-04: Sign out becomes hard to find or reach
- **Category:** security / usability
- **Hazard / threat:** Moving Sign out into a menu hides it in the rail or from the keyboard, so people leave sessions open.
- **Harm:** A session stays open on a shared machine.
- **Severity:** minor  **Probability:** low  **Risk before mitigation:** acceptable
- **Control:** REQ-TT-040-01, REQ-TT-040-09 (in the menu in both layouts, by keyboard, tested)
- **Residual risk:** acceptable.

## Privacy screen (GDPR)
- **Personal data processed:** a display preference (theme, mode) linked to the account. Not sensitive.
- **Lawful basis / special-category condition:** legitimate interest (the person sets it themselves).
- **DPIA needed or updated:** no.
