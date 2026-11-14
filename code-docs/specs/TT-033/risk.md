---
title: "Risk analysis: TT-033"
summary: "Risk of TT-033: A wrong or partial value is copied; A secret stays in the page; Silent failure again and 1 more."
type: "spec"
status: "done"
tags: ["spec", "tt-033"]
aliases: ["TT-033"]
related: []
updated: 2026-11-06
---

# Risk analysis: TT-033

_Status: G2 approved (relayed, 2026-11-06). Class A screen._

### RISK-TT-033-01: A wrong or partial value is copied
- **Category:** usability / data integrity
- **Hazard / threat:** The fallback copies the current page selection instead of the value, or trims or reformats it (recovery codes joined differently, whitespace).
- **Sequence of events:** The text area does not get focus inside a dialog's focus trap, so `execCommand` copies whatever else is selected.
- **Harm:** A person saves a wrong recovery code or token and is locked out later, or passes on a wrong password.
- **Severity:** moderate  **Probability:** medium  **Risk before mitigation:** not acceptable
- **Control:** REQ-TT-033-02 (text area inside the button's container, so the dialog's focus trap allows focus; tested in a dialog), REQ-TT-033-04, REQ-TT-033-05 (each place read back exactly)
- **Residual risk:** acceptable.

### RISK-TT-033-02: A secret stays in the page
- **Category:** security
- **Hazard / threat:** The temporary text area holding a token, recovery codes or a password is left in the DOM.
- **Harm:** The secret survives longer than the panel that shows it (screenshots, extensions).
- **Severity:** minor  **Probability:** low  **Risk before mitigation:** acceptable
- **Control:** REQ-TT-033-02 (removed in a `finally`; tested that no text area remains). Copying a secret to the clipboard on request is intended and unchanged.
- **Residual risk:** acceptable.

### RISK-TT-033-03: Silent failure again
- **Category:** usability
- **Hazard / threat:** Both methods fail (old browser, policy) and the button does nothing.
- **Harm:** The person believes the value is copied and loses a one-time token or codes.
- **Severity:** moderate  **Probability:** low  **Risk before mitigation:** acceptable
- **Control:** REQ-TT-033-03
- **Residual risk:** acceptable.

### RISK-TT-033-04: The test does not prove the LAN case
- **Category:** verification
- **Hazard / threat:** Playwright runs on `localhost`, a secure context, so a test could pass through the Clipboard API without exercising the fallback.
- **Control:** REQ-TT-033-02 (a test removes `navigator.clipboard` before load, the same state as plain http on a LAN IP); the maintainer's manual check over the LAN IP is recorded in verification.md if available.
- **Residual risk:** acceptable.

## Privacy screen (GDPR)
- **Personal data processed:** usernames in the copied credentials (already shown on screen).
- **Lawful basis / special-category condition:** unchanged.
- **DPIA needed or updated:** no.
