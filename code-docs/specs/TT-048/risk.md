---
title: "Risk analysis: TT-048"
summary: "Risk of TT-048: One stack's sign-in ends another stack's session; The cookie name reveals the secret key; Administration shown to the wrong people."
type: "spec"
status: "done"
tags: ["spec", "tt-048"]
aliases: ["TT-048"]
related: []
updated: 2026-11-07
---

# Risk analysis: TT-048

_Status: G2 approved by the main session on the maintainer's behalf (delegation, 2026-11-07). Class A screen._

### RISK-TT-048-01: One stack's sign-in ends another stack's session
- **Category:** availability, usability
- **Hazard / threat:** several stacks on one host share the `tt_session` cookie; a sign-in on one replaces the others' cookie.
- **Sequence of events:** sign in on localhost:6177, then use a tab on localhost:5173: its next request is refused and the sign-in page shows.
- **Harm:** repeated sign-ins; work in an open dialog lost; a person learns to ignore sign-in prompts.
- **Severity:** minor  **Probability:** high  **Risk before mitigation:** acceptable
- **Control:** REQ-TT-048-01, REQ-TT-048-02
- **Residual risk:** acceptable. Two stacks that share one `.env` (same key) still share the cookie, as they share sessions only if they share the database.

### RISK-TT-048-02: The cookie name reveals the secret key
- **Category:** security (confidentiality)
- **Hazard / threat:** a cookie name derived from `TRACKER_SECRET_KEY` gives away bits of the key.
- **Sequence of events:** someone reads the cookie name in a browser and works back to the key.
- **Harm:** TOTP secrets and webhook URLs encrypted with the key could be read.
- **Severity:** serious  **Probability:** very low  **Risk before mitigation:** acceptable
- **Control:** REQ-TT-048-01 (an HMAC over a fixed label, truncated to 32 bits: one-way, and the key is 256 random bits)
- **Residual risk:** acceptable.

### RISK-TT-048-03: Administration shown to the wrong people
- **Category:** security (access rights)
- **Hazard / threat:** the menu shows Users or Security events to a role that may not use them.
- **Sequence of events:** a wrong role check while moving the links.
- **Harm:** confusion only: the server refuses the data (403), it never decides in the UI.
- **Severity:** minor  **Probability:** low  **Risk before mitigation:** acceptable
- **Control:** REQ-TT-048-03 (a browser test per role)
- **Residual risk:** acceptable.
