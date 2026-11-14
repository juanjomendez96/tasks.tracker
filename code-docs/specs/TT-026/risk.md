---
title: "Risk: TT-026"
summary: "Risk of TT-026: Application admins reach project content; A project nobody can manage; Removing the last admin by mistake and 1 more."
type: "spec"
status: "done"
tags: ["spec", "tt-026"]
aliases: ["TT-026"]
related: []
updated: 2026-11-03
---

# Risk: TT-026

_Status: G3 approved by the maintainer on 2026-11-03. Class A: the regulated sections are not applicable
(docs/samd/config.md)._

### RISK-TT-026-01: Application admins reach project content
- **Hazard:** access rights become read rights: an application admin who is not a member sees tasks, ideas or analytics.
- **Risk before mitigation:** medium (privacy of projects the admin is not in).
- **Control:** a separate check for access management only (`projects.get_project_for_access`), used only by the members service; every other service keeps `get_project` / `visible_clause`. Tested by REQ-TT-026-02.
- **Residual:** an application admin can still give themselves a role, then see the content. Accepted (D1): they are trusted with accounts already, and each grant is a `membership.changed` security event with the actor.

### RISK-TT-026-02: A project nobody can manage
- **Hazard:** with the one-admin rule gone, a project is left with no admin and its members cannot change access.
- **Risk before mitigation:** low.
- **Control:** application admins can always manage access from the Users page (REQ-TT-026-01, -06), and the Access view marks "No admin".
- **Residual:** none beyond needing an application admin, which the application always has (last-app-admin rule kept).

### RISK-TT-026-03: Removing the last admin by mistake
- **Hazard:** a click demotes or removes the only admin.
- **Risk before mitigation:** low.
- **Control:** a confirmation that names the project and says it will have no admin (REQ-TT-026-07); it can be undone from the Users page.
- **Residual:** low.

### RISK-TT-026-04: Project names and members visible to application admins
- **Hazard:** application admins see the names and members of every project.
- **Risk before mitigation:** low.
- **Control:** none (accepted: maintainer decision D1; only names, members and roles are shown, never content).
- **Residual:** low.
