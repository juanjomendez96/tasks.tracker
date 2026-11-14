---
title: "Risk analysis: TT-034"
summary: "Risk of TT-034: api or db exposed to the network; The default setup changes; A second stack talks to the wrong one and 1 more."
type: "spec"
status: "done"
tags: ["spec", "tt-034"]
aliases: ["TT-034"]
related: []
updated: 2026-11-06
---

# Risk analysis: TT-034

_Status: G2 approved (relayed, 2026-11-06). Class A screen._

### RISK-TT-034-01: api or db exposed to the network
- **Category:** security (network exposure)
- **Hazard / threat:** Rewriting the port mappings drops the `127.0.0.1` prefix, so the API or Postgres (fixed password `tracker`) listens on every interface.
- **Sequence of events:** `"${API_PORT:-8000}:8000"` written without the host IP.
- **Harm:** Anyone on the network reads or changes the database.
- **Severity:** serious  **Probability:** low  **Risk before mitigation:** not acceptable
- **Control:** REQ-TT-034-02 (unit test on `docker compose config` with `BIND_ADDRESS=0.0.0.0`: api and db stay on 127.0.0.1); REQ-TT-034-01
- **Residual risk:** acceptable.

### RISK-TT-034-02: The default setup changes
- **Category:** availability
- **Hazard / threat:** An existing `.env` without the new variables, or an unset variable, yields an empty port and compose fails or picks a random port.
- **Sequence of events:** `${API_PORT}` without a default.
- **Harm:** The maintainer's stack does not start after pulling. No data lost.
- **Severity:** minor  **Probability:** low  **Risk before mitigation:** acceptable
- **Control:** REQ-TT-034-01 (every variable has today's value as default; tested with no variable set)
- **Residual risk:** acceptable.

### RISK-TT-034-03: A second stack talks to the wrong one
- **Category:** data integrity
- **Hazard / threat:** e2e, `make doctor` or Claude reach the default stack (port 5173/8000) while the person means the worktree's, and seed or change data in the maintainer's dev database, or a test passes against the wrong code.
- **Sequence of events:** `make e2e` keeps `localhost:5173`; `.mcp.json` keeps `:8000`.
- **Harm:** Test data in the dev database; a false green.
- **Severity:** minor  **Probability:** medium  **Risk before mitigation:** acceptable
- **Control:** REQ-TT-034-04 (make targets read the stack's own ports), REQ-TT-034-05 (`.mcp.json` follows `TRACKER_API_URL`), REQ-TT-034-03 (the new `.env` stores the ports and project name, so later `make` and `docker compose` calls in the worktree use them)
- **Residual risk:** acceptable (a person who sets nothing in a worktree still gets the defaults, as today; the docs say so).

### RISK-TT-034-04: Sign-in or report links break on a moved UI port
- **Category:** usability
- **Hazard / threat:** `CORS_ORIGINS` and `TRACKER_PUBLIC_URL` keep `:5173` while the UI is on another port.
- **Harm:** Report links point to the wrong address. (Same-origin requests through the Vite proxy do not need CORS.)
- **Severity:** minor  **Probability:** medium  **Risk before mitigation:** acceptable
- **Control:** REQ-TT-034-03
- **Residual risk:** acceptable.

## Privacy screen (GDPR)
- **Personal data processed:** none new.
- **Lawful basis / special-category condition:** N/A
- **DPIA needed or updated:** no.
