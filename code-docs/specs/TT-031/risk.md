---
title: "Risk analysis: TT-031"
summary: "Risk of TT-031: Broken board navigation; The board list cannot be reached with the keyboard or a.; Existing browser tests break or are weakened and 1 more."
type: "spec"
status: "done"
tags: ["spec", "tt-031"]
aliases: ["TT-031"]
related: []
updated: 2026-11-04
---

# Risk analysis: TT-031

_Status: draft for gate G2. Class A screen._

### RISK-TT-031-01: Broken board navigation
- **Category:** usability
- **Hazard / threat:** Picking a board does not change the URL (a state-only switch), so links, reload and Back stop working, or the trigger names a different board than the one shown.
- **Sequence of events:** The menu item sets state instead of routing; the trigger reads a stale board.
- **Harm:** The person works on the wrong board or cannot share a link. No data changes.
- **Severity:** minor  **Probability:** low  **Risk before mitigation:** acceptable
- **Control:** REQ-TT-031-01, REQ-TT-031-03 (items are router links; the trigger is derived from the URL's board)
- **Residual risk:** acceptable.

### RISK-TT-031-02: The board list cannot be reached with the keyboard or a screen reader
- **Category:** usability (accessibility)
- **Hazard / threat:** A menu that only opens on click, loses focus or lacks roles cannot be used without a mouse.
- **Sequence of events:** A hand-made popup without menu roles and focus handling.
- **Harm:** Keyboard and screen reader users cannot switch boards.
- **Severity:** minor  **Probability:** low  **Risk before mitigation:** acceptable
- **Control:** REQ-TT-031-05, REQ-TT-031-02 (Radix menu roles and focus handling, `aria-checked` on the current board)
- **Residual risk:** acceptable.

### RISK-TT-031-03: Existing browser tests break or are weakened
- **Category:** verification
- **Hazard / threat:** Three e2e assertions find the board as a link in `navigation "Boards"`; they fail, or are deleted rather than moved, and the redirect they protect goes unchecked.
- **Sequence of events:** The nav is removed without updating `analytics.spec.ts`, `analytics-people.spec.ts` and `roadmap.spec.ts`.
- **Harm:** A red CI or a lost check. No data changes.
- **Severity:** minor  **Probability:** medium  **Risk before mitigation:** acceptable
- **Control:** REQ-TT-031-01 (the three assertions read the trigger's name instead; the full `make e2e` runs before G4)
- **Residual risk:** acceptable.

### RISK-TT-031-04: A new third-party package
- **Category:** SOUP
- **Hazard / threat:** `@radix-ui/react-dropdown-menu` brings a defect or a known vulnerability, or an unpinned upgrade changes behaviour.
- **Sequence of events:** A range version resolves to a newer release; a vulnerability in the package tree.
- **Harm:** The menu misbehaves. No data changes.
- **Severity:** minor  **Probability:** low  **Risk before mitigation:** acceptable
- **Control:** REQ-TT-031-05 (behaviour proven by the e2e test); ADR-0010 (exact pin, licence, release age and `npm audit` recorded)
- **Residual risk:** acceptable.

## Privacy screen (GDPR)
- **Personal data processed:** none new.
- **Lawful basis / special-category condition:** N/A
- **DPIA needed or updated:** no.
