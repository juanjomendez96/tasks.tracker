---
title: "Risk analysis: TT-046"
summary: "Risk of TT-046: Search shows tasks or ideas of a project the person cannot.; The answer reveals a project through the hint or a count; Recent shows one account's tasks to another account in the. and 2 more."
type: "spec"
status: "done"
tags: ["spec", "tt-046"]
aliases: ["TT-046"]
related: []
updated: 2026-11-07
---

# Risk analysis: TT-046

_Status: G2 approved by the main session on the maintainer's behalf (delegation, 2026-11-07). Class A screen._

### RISK-TT-046-01: Search shows tasks or ideas of a project the person cannot see
- **Category:** security (confidentiality)
- **Hazard / threat:** A non-member, an application admin or auditor, or anyone but the owner of a personal project reads titles, keys or the existence of tasks and ideas through the palette.
- **Control:** REQ-TT-046-01 (server-side `visible_clause` only; per-role tests), REQ-TT-046-07 (browser test with a second person)
- **Residual risk:** acceptable.

### RISK-TT-046-02: The answer reveals a project through the hint or a count
- **Category:** security (confidentiality)
- **Hazard / threat:** A `project` hint for an invisible project gives a different answer (404, a count, a different order), confirming that it exists.
- **Control:** REQ-TT-046-04 (an invisible hint is ignored: same answer as none), REQ-TT-046-05 (rows only, no totals)
- **Residual risk:** acceptable.

### RISK-TT-046-03: Recent shows one account's tasks to another account in the same browser
- **Category:** security (confidentiality), privacy
- **Hazard / threat:** `localStorage` is per browser, not per account; a shared browser would show the previous account's recent task titles.
- **Control:** REQ-TT-046-08 (stored under a key per account)
- **Residual risk:** acceptable: an entry stays after the person loses access to its project until it falls off the list (5 entries); it is a title they already opened in this browser, and opening it gives the board's not found.

### RISK-TT-046-04: Search is slow or loads the server on every keystroke
- **Category:** availability
- **Hazard / threat:** Each keystroke runs an unindexed scan over every task.
- **Control:** REQ-TT-046-06 (GIN index, same expression), REQ-TT-046-05 (limit at most 20); client debounce and cancelled stale requests (design)
- **Residual risk:** acceptable (the title `ILIKE` fallback is not indexed; a few thousand tasks scan in milliseconds).

### RISK-TT-046-05: User text breaks the query
- **Category:** reliability
- **Hazard / threat:** tsquery operators or huge numbers in `q` raise a database error (500).
- **Control:** REQ-TT-046-03 (only word characters reach `to_tsquery`), REQ-TT-046-02 (numbers beyond 32 bits are not keys)
- **Residual risk:** acceptable.

## Privacy screen (GDPR)
- **Personal data processed:** task and idea titles (may contain personal details written by users), shown only to people who can already read them; Recent keeps id, key, title and slugs of up to 5 tasks in the browser.
- **Lawful basis / special-category condition:** unchanged (legitimate interest of the team using the tool); no special category.
- **DPIA needed or updated:** no.
