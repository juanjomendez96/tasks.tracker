---
title: "Risk analysis: TT-012"
summary: "Risk of TT-012: Everyone is locked out; A project is left without an admin; A removed person keeps access and 4 more."
type: "spec"
status: "done"
tags: ["spec", "tt-012"]
aliases: ["TT-012"]
related: []
updated: 2026-11-03
---

# Risk analysis: TT-012

_Status: draft for gate G2 (pending maintainer approval). Class A screen. Severity minor / moderate / serious;
probability low / medium._

### RISK-TT-012-01: Everyone is locked out
- **Category:** security (ISO 27001)
- **Hazard / threat:** The last application admin, or the admin doing the removal, removes their own access.
- **Sequence of events:** An admin removes themselves or the only other admin; no one can manage accounts.
- **Harm:** The tracker cannot be administered without database access.
- **Severity:** serious  **Probability:** low  **Risk before mitigation:** not acceptable
- **Control:** REQ-TT-012-03, REQ-TT-012-14
- **Residual risk:** acceptable. Refused on the server and shown in the UI.

### RISK-TT-012-02: A project is left without an admin
- **Category:** data integrity (GxP screen)
- **Hazard / threat:** Removing a user deletes the only project admin membership of a project.
- **Sequence of events:** The project can no longer be administered (members, boards, settings).
- **Harm:** The project is stuck until someone edits the database.
- **Severity:** moderate  **Probability:** medium  **Risk before mitigation:** not acceptable
- **Control:** REQ-TT-012-02, REQ-TT-012-14
- **Residual risk:** acceptable.

### RISK-TT-012-03: A removed person keeps access
- **Category:** security (ISO 27001)
- **Hazard / threat:** A session cookie, pending sign-in or personal token keeps working after removal.
- **Sequence of events:** Removal only flags the account; credentials stay valid.
- **Harm:** Project data read or changed by someone who should no longer have access.
- **Severity:** serious  **Probability:** medium  **Risk before mitigation:** not acceptable
- **Control:** REQ-TT-012-01
- **Residual risk:** acceptable. One transaction ends sessions and revokes tokens; tested with a credential that worked before.

### RISK-TT-012-04: Someone is removed by mistake
- **Category:** data integrity (GxP screen)
- **Hazard / threat:** An admin removes the wrong person or the wrong project access.
- **Sequence of events:** One click removes access without warning.
- **Harm:** Lost work time; access must be granted again by hand.
- **Severity:** minor  **Probability:** medium  **Risk before mitigation:** acceptable
- **Control:** REQ-TT-012-08, REQ-TT-012-15, REQ-TT-012-05
- **Residual risk:** acceptable. Removal is a second, deliberate step after Disable; Disable alone is fully reversible. After a removal, enabling brings the account back and project access is granted again by hand.

### RISK-TT-012-05: Project admins see every username
- **Category:** privacy (GDPR)
- **Hazard / threat:** The member picker lists active accounts to project admins who are not application admins.
- **Sequence of events:** A project admin opens Members and sees usernames of people outside their projects.
- **Harm:** Disclosure of who has an account. Low: usernames only, same organisation.
- **Severity:** minor  **Probability:** medium  **Risk before mitigation:** acceptable
- **Control:** REQ-TT-012-07
- **Residual risk:** acceptable. Only project admins, only id, username and display name, only active accounts. Typing a username already revealed whether it existed.

### RISK-TT-012-06: Removal leaves no trace
- **Category:** data integrity (GxP screen)
- **Hazard / threat:** Memberships are deleted and nobody can tell who did it or when.
- **Sequence of events:** Removal deletes rows without an event.
- **Harm:** Access changes cannot be audited.
- **Severity:** moderate  **Probability:** low  **Risk before mitigation:** not acceptable
- **Control:** REQ-TT-012-04
- **Residual risk:** acceptable.

### RISK-TT-012-07: Adding to several projects half-fails silently
- **Category:** data integrity (GxP screen)
- **Hazard / threat:** One of several grants fails and the admin believes all succeeded.
- **Sequence of events:** Several requests are sent; one is refused.
- **Harm:** A person lacks access they were thought to have.
- **Severity:** minor  **Probability:** low  **Risk before mitigation:** acceptable
- **Control:** REQ-TT-012-11
- **Residual risk:** acceptable. Each failure is shown by project name.

## Privacy screen (GDPR)
- **Personal data processed:** username and display name of accounts (already stored); no new fields.
- **Lawful basis / special-category condition:** N/A (personal tool; no health data).
- **DPIA needed or updated:** no. No new data; removal keeps the account row (no erasure requested by the ticket).
