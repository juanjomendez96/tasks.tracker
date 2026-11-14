---
title: "Risk analysis: TT-024"
summary: "Risk of TT-024: Per-person figures seen by people who should not see them; The table is used to rank or pressure people; Work attributed to the wrong person and 1 more."
type: "spec"
status: "done"
tags: ["spec", "tt-024"]
aliases: ["TT-024"]
related: []
updated: 2026-11-03
---

# Risk analysis: TT-024

_Status: draft for gate G2. Class A screen._

### RISK-TT-024-01: Per-person figures seen by people who should not see them
- **Category:** privacy (GDPR)
- **Hazard / threat:** A member, auditor or outsider reads someone else's activity figures.
- **Sequence of events:** The route checks only project membership, or the UI hides rows the API still returns.
- **Harm:** Disclosure of personal data about how someone works.
- **Severity:** serious  **Probability:** medium  **Risk before mitigation:** not acceptable
- **Control:** REQ-TT-024-06, REQ-TT-024-07, REQ-TT-024-05
- **Residual risk:** acceptable. Rules in the service, tested per role, including drill-downs.

### RISK-TT-024-02: The table is used to rank or pressure people
- **Category:** privacy (GDPR)
- **Hazard / threat:** Counts are read as productivity scores and compared between people.
- **Sequence of events:** The page sorts or colours by a number, or labels a "top" person.
- **Harm:** Unfair judgement of people; chilling effect; possibly unlawful monitoring of employees.
- **Severity:** serious  **Probability:** medium  **Risk before mitigation:** not acceptable
- **Control:** REQ-TT-024-08, REQ-TT-024-07, REQ-TT-024-09
- **Residual risk:** acceptable for personal and small-team use; see the privacy screen before using with employees.

### RISK-TT-024-03: Work attributed to the wrong person
- **Category:** data integrity (GxP screen)
- **Hazard / threat:** Claude's actions with a person's token are counted as that person's work, or the other way round.
- **Sequence of events:** Attribution by `actor_user_id` alone.
- **Harm:** Misleading figures about a person.
- **Severity:** moderate  **Probability:** medium  **Risk before mitigation:** not acceptable
- **Control:** REQ-TT-024-01
- **Residual risk:** acceptable. Rows with `actor = claude` go to Claude, shown as "+N via Claude" on the person.

### RISK-TT-024-04: The tab is slow
- **Category:** usability (performance)
- **Hazard / threat:** Per-person aggregation over the history is slow on big projects.
- **Sequence of events:** One query per person or per metric.
- **Harm:** The page stops being usable.
- **Severity:** minor  **Probability:** low  **Risk before mitigation:** acceptable
- **Control:** REQ-TT-024-10
- **Residual risk:** acceptable.

## Privacy screen (GDPR)
- **Personal data processed:** username, display name and account status of project members and contributors, and figures derived per person from the existing activity log (tasks done, created, commented, reviews, lead and cycle times, open tasks created). No new data is collected or stored; figures are computed on request.
- **Purpose:** help a team see how work flows (where review piles up, who carries what), not to rate individuals.
- **Lawful basis / special-category condition:** Art. 6(1)(f) legitimate interest of the team running its own work, with the safeguards above (self-access, admin-only, opt-out setting, no rankings). No special-category data. For personal use of the tracker (one person), GDPR's household exemption may apply.
- **Data subject rights:** each person sees their own figures (transparency, access); figures disappear when the setting is off; nothing to erase because nothing is stored.
- **DPIA needed or updated:** **not for personal or small-team use as shipped.** If the tracker is used by an organisation with employees, systematic per-person activity figures are monitoring of employees: a DPIA screening (and, depending on the country, works-council consultation) is needed before turning the People tab on. README states this.
