---
title: "Risk analysis: TT-025"
summary: "Risk of TT-025: The personal token leaks; The hook slows down or breaks Claude Code; Work is attributed to the wrong session or person and 1 more."
type: "spec"
status: "done"
tags: ["spec", "tt-025"]
aliases: ["TT-025"]
related: []
updated: 2026-11-03
---

# Risk analysis: TT-025

_Status: draft for gate G2. Class A screen._

### RISK-TT-025-01: The personal token leaks
- **Category:** security (ISO 27001)
- **Hazard / threat:** The hook prints or logs the token, or an error message contains the Authorization header.
- **Sequence of events:** A failed request is logged verbosely; the log or the transcript ends up shared.
- **Harm:** Anyone with the token acts as the person in the tracker.
- **Severity:** serious  **Probability:** low  **Risk before mitigation:** not acceptable
- **Control:** REQ-TT-025-10, REQ-TT-025-13
- **Residual risk:** acceptable. Tested by scanning every output for the token.

### RISK-TT-025-02: The hook slows down or breaks Claude Code
- **Category:** safety (ISO 14971 screen, availability of the tool)
- **Hazard / threat:** A slow or failing tracker makes every session start wait or error.
- **Sequence of events:** The hook waits on a dead socket or exits non-zero.
- **Harm:** Claude Code is slow or unusable while the tracker is down.
- **Severity:** moderate  **Probability:** medium  **Risk before mitigation:** not acceptable
- **Control:** REQ-TT-025-09
- **Residual risk:** acceptable.

### RISK-TT-025-03: Work is attributed to the wrong session or person
- **Category:** data integrity (GxP screen)
- **Hazard / threat:** Tasks are linked to another person's session, or to a stale one.
- **Sequence of events:** Several sessions are open; links go to the wrong one.
- **Harm:** Misleading history of what a session did.
- **Severity:** minor  **Probability:** medium  **Risk before mitigation:** acceptable
- **Control:** REQ-TT-025-06, REQ-TT-025-07
- **Residual risk:** acceptable. Same owner and channel only; most recently active session; stale sessions excluded.

### RISK-TT-025-04: Paths reveal local details
- **Category:** privacy (GDPR)
- **Hazard / threat:** Working directory and transcript paths include the person's home folder name.
- **Sequence of events:** Session records are visible to project members.
- **Harm:** Minor disclosure of a local username.
- **Severity:** minor  **Probability:** medium  **Risk before mitigation:** acceptable
- **Control:** REQ-TT-025-12, REQ-TT-025-06
- **Residual risk:** acceptable. Paths only, visible under the project's rules; content never stored.

## Privacy screen (GDPR)
- **Personal data processed:** session owner (user id), local paths (may contain a username), git branch and commit, model name.
- **Lawful basis / special-category condition:** N/A (personal tool; legitimate interest in a work log).
- **DPIA needed or updated:** no.
