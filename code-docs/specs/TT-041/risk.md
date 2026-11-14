---
title: "Risk analysis: TT-041"
summary: "Risk of TT-041: A personal project's content reaches someone else; Someone is given a way into a personal project; A new service forgets the rule and 6 more."
type: "spec"
status: "done"
tags: ["spec", "tt-041"]
aliases: ["TT-041"]
related: []
updated: 2026-11-07
---

# Risk analysis: TT-041

_Status: G2 approved by the main session on the maintainer's behalf on 2026-11-07. Class A screen; the
security risks are the point of this analysis (ADR-0012)._

### RISK-TT-041-01: A personal project's content reaches someone else
- **Category:** security (confidentiality)
- **Hazard / threat:** an application admin, an application auditor or another user reads a personal project's tasks, ideas, notes, analytics or events.
- **Sequence of events:** a read path that checks memberships but not the personal owner (auditors see every project through `visible_clause`; admins reach every project's access through `get_project_for_access`; the SSE stream sends per project).
- **Harm:** private to-dos disclosed, against the promise of the feature.
- **Severity:** serious  **Probability:** medium  **Risk before mitigation:** unacceptable
- **Control:** REQ-TT-041-09, REQ-TT-041-10 (the rule lives in `permissions.project_role` / `visible_clause` / `can_see`, which every service already uses; a test per role and channel)
- **Residual risk:** acceptable.

### RISK-TT-041-02: Someone is given a way into a personal project
- **Category:** security (access rights)
- **Hazard / threat:** the owner or an application admin adds a member or a board role, or a grant of admin rights to every project includes personal ones.
- **Sequence of events:** the members API, `set_board_member` or `grant_admin_everywhere` used on a personal project.
- **Harm:** a lasting share of private data.
- **Severity:** serious  **Probability:** low  **Risk before mitigation:** unacceptable
- **Control:** REQ-TT-041-11 (members and board roles refused; the grant skips personal projects), REQ-TT-041-09 (a membership row on a personal project gives nothing: the owner check comes first)
- **Residual risk:** acceptable.

### RISK-TT-041-03: A new service forgets the rule
- **Category:** security (maintainability)
- **Hazard / threat:** a future read path filters by `ProjectMembership` directly instead of `permissions`.
- **Sequence of events:** a developer writes a query of their own.
- **Harm:** as RISK-TT-041-01.
- **Severity:** serious  **Probability:** low  **Risk before mitigation:** acceptable
- **Control:** REQ-TT-041-09 (tests across every channel listed; ADR-0012 and CLAUDE.md say the rule; the owner has no membership row, so a raw membership query finds nothing to leak)
- **Residual risk:** acceptable.

### RISK-TT-041-04: Assigning reveals or grants
- **Category:** security
- **Hazard / threat:** assigning a person who cannot see the board, or probing usernames through the refusal message.
- **Sequence of events:** `assignee_id` or MCP `assignee` with someone outside the board.
- **Harm:** a task named after a person who cannot open it; account enumeration.
- **Severity:** minor  **Probability:** medium  **Risk before mitigation:** acceptable
- **Control:** REQ-TT-041-01 (only writers of that board; one message for unknown and not allowed), REQ-TT-041-04
- **Residual risk:** acceptable.

### RISK-TT-041-05: My work shows tasks the person can no longer see
- **Category:** security
- **Hazard / threat:** the list keeps tasks assigned to the person in a project they were removed from.
- **Sequence of events:** D2 keeps the assignee after access is lost.
- **Harm:** content of a project the person left.
- **Severity:** moderate  **Probability:** medium  **Risk before mitigation:** unacceptable
- **Control:** REQ-TT-041-12 (the list is filtered by `visible_clause` at request time)
- **Residual risk:** acceptable.

### RISK-TT-041-06: Metadata of personal projects in the security trail
- **Category:** security (confidentiality)
- **Hazard / threat:** application admins and auditors read security events (`analytics.exported`, `report.*`) made in a personal project.
- **Sequence of events:** the owner exports a CSV or schedules a report on their personal project.
- **Harm:** an action name and ids, no content.
- **Severity:** negligible  **Probability:** medium  **Risk before mitigation:** acceptable
- **Control:** none (accepted: security events carry ids and action names only, and the trail must stay complete for audit)
- **Residual risk:** acceptable.

### RISK-TT-041-07: An existing project already has the slug `personal`
- **Category:** availability
- **Hazard / threat:** after the change, `/p/personal` and `project: "personal"` reach the caller's own project, not the old one.
- **Sequence of events:** a project created before this change was named "Personal".
- **Harm:** that project is reachable only by id until renamed; no data is lost or shown to anyone else.
- **Severity:** minor  **Probability:** low  **Risk before mitigation:** acceptable
- **Control:** REQ-TT-041-08 (the word is reserved for new projects)
- **Residual risk:** acceptable (checked on the dev database before release; see verification.md).

### RISK-TT-041-08: A removed user's private tasks are destroyed
- **Category:** data integrity
- **Hazard / threat:** someone deletes a personal project when its owner leaves.
- **Sequence of events:** project deletion by an admin.
- **Harm:** loss of the owner's records (the history must keep them).
- **Severity:** moderate  **Probability:** low  **Risk before mitigation:** acceptable
- **Control:** REQ-TT-041-11 (nobody can delete a personal project)
- **Residual risk:** acceptable.

### RISK-TT-041-09: A uniqueness refusal hints that a personal project exists
- **Category:** security (confidentiality)
- **Hazard / threat:** a project admin who tries a key (e.g. `ANAOWNER`) or a name whose address is `personal-<username>` is told it is taken.
- **Sequence of events:** project keys and slugs are unique across all projects, personal ones included.
- **Harm:** someone learns that a person probably opened their personal board; no name, task or content.
- **Severity:** negligible  **Probability:** low  **Risk before mitigation:** acceptable
- **Control:** none (accepted: added during the build's security review; hiding it would need per-owner key spaces, a larger change than the harm)
- **Residual risk:** acceptable.
