---
title: "Scope: TT-012 Remove users from the application and projects; redesign user and access management"
summary: "Change type: feature (released as fix:, patch). Ticket: TT-012. Status: draft for gate G1 (pending maintainer approval)."
type: "spec"
status: "done"
tags: ["spec", "tt-012"]
aliases: ["TT-012"]
related: []
updated: 2026-11-03
---

# Scope: TT-012 Remove users from the application and projects; redesign user and access management

_Change type: feature (released as `fix:`, patch). Ticket: TT-012. Status: draft for gate G1 (pending maintainer approval)._

## Goal
Application admins can take a person out of a project, or out of the application, in one clear step, and the
screens that manage people and their project access are easier to read and use. Today removal from a project is
hidden ("No access" in a dialog, or a button in project settings), and the application only offers "Disable",
which keeps every membership.

## Problem report
N/A (feature).

## Decisions
| # | Question | Decision |
|---|---|---|
| D1 | What "remove from the application" means | **Option (a), chosen by the maintainer on 2026-11-03.** A removed user is disabled, has no project or board memberships, no sessions or pending sign-ins, and no working personal tokens. The account row stays, so the history keeps the name and `activity_log` stays append-only. No real delete. |
| D2 | Disable and Remove both in the UI? | **Decided by the maintainer on 2026-11-03: keep both, in two steps.** **Disable** stays as it is (signs out, revokes tokens, keeps memberships; **Enable** gives everything back). **Remove** is offered only on a disabled account and takes away every project and board membership. Enabling a removed account brings it back with no project access. |
| D3 | Removing yourself | **Decided by the maintainer on 2026-11-03: not allowed.** An admin can neither disable nor remove their own account. |
| D4 | A user who is the only admin of a project | **Decided by the maintainer on 2026-11-03:** removal is refused, naming those projects, until another project admin is added. Nothing is changed. |

## In scope
- **Remove from the application** (D1 to D4), with a confirmation that says what will happen.
- **Remove from a project** as an explicit action with a confirmation, in project Settings → Members and in the
  user's panel on the Users page.
- **Users page redesign:**
  - search by username or display name;
  - removed accounts hidden by default, with a "Show removed" switch (disabled accounts stay visible, marked);
  - each row shows role, status and the projects the person is in (chips with their role);
  - a row opens one **user panel** (account, project access, remove) instead of several buttons per row.
- **Project access:**
  - in the user panel: the person's role in each project the admin administers, and **add to several projects at
    once** with one role;
  - an **Access** view on the Users page: people × projects, a role picker in each cell.
- **Settings → Members:** add a person by **picking from a list** of active people who are not members yet.
- **The "one admin" rules are visible:** where an action would leave a project without an admin, or the
  application without an enabled admin, the control is disabled and says why. The server still enforces both.

## Out of scope
- A real delete of accounts, anonymising history, or exporting a person's data (D1 chose option (a)).
- Per-board roles in the new screens: they stay in project Settings → Members.
- Removing users or memberships through MCP (destructive structure changes stay out of MCP, CLAUDE.md).
- Inviting by email, groups or teams, bulk user import.
- Pagination of the users list (a personal tracker has few accounts).

## Affected software items
| Item | Safety class | How it is affected |
|---|---|---|
| Backend API (`app/api`, `app/services`) | A | New `remove_user` service and route; `UserOut` lists project memberships; new member-candidates route for project admins. |
| MCP server | A | None. |
| Frontend (`frontend/`) | A | Users page rebuilt (search, filter, user panel, access view); Members picker and confirmations. |
| Database | A | No schema change and no migration. |

## Regulatory impact screen
Not a medical device. Class A.

| Question | Answer | Notes |
|---|---|---|
| Can this change affect patient safety or a clinical output? (ISO 14971) | no | No clinical function. |
| Does it change how personal or health data is collected, stored, shared or deleted? (GDPR) | yes (low) | Usernames become visible to project admins in the member picker. Removal keeps the account row (no erasure). See risk.md privacy screen. |
| Does it touch authentication, authorization, secrets, network exposure or logging? (ISO 27001) | yes | Removal ends sessions and revokes tokens; new security events; new role-checked routes. |
| Does it create, change or delete a GxP record or its audit trail? (ALCOA+) | yes (low) | Membership rows are deleted on removal; each removal is a security event. `activity_log` untouched. |
| Does it add or update third-party software (SOUP)? (IEC 62304) | no | |
| Does it change user-facing behavior, labeling or instructions for use? | yes | Users page and Members tab change. CLAUDE.md and README updated. |

## Safety impact
No patient or clinical impact. Main risks: locking everyone out, leaving a project without an admin, a removed
person keeping access through a live session or token, and removing someone by mistake. Each has a control in
risk.md.
