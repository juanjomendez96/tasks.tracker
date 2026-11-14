---
title: "Scope: TT-007 Login with MFA (TOTP via QR) and two-level role-based access"
summary: "Change type: feature. Ticket: TT-007. Regulatory class: IEC 62304 Class A for every software item (see docs/samd/config.md). Status: drafted, awaiting G1 (maintainer)."
type: "spec"
status: "draft"
tags: ["spec", "tt-007"]
aliases: ["TT-007"]
related: []
updated: 2026-11-03
---

# Scope: TT-007 Login with MFA (TOTP via QR) and two-level role-based access

_Change type: feature. Ticket: TT-007. Regulatory class: IEC 62304 Class A for every software item (see `docs/samd/config.md`). Status: drafted, awaiting G1 (maintainer)._

## Goal
Tasks Tracker has one shared bearer token (`TRACKER_TOKEN`) and no notion of users. Anyone with the token can read and change everything, nothing records who did what, and the app cannot safely be shared with other people or exposed beyond localhost.

This change gives every person their own account. People sign in with a username, a password and a one-time code from an authenticator app (TOTP, enrolled by scanning a QR code). What each person may see and do is decided by two levels of roles: the application, and each project and board. Claude uses a personal API token instead of the shared token, and every change is recorded against the real user.

No email address is used anywhere.

## Problem report
N/A (feature).

## In scope
1. **Accounts and sign-in.** Username and password accounts created by an application admin; no self sign-up. Passwords hashed with Argon2id. Sessions in httpOnly, SameSite=Lax cookies (Secure when the request is HTTPS), expiring 12 hours after they are created. Five failed sign-in steps lock the account for 15 minutes.
2. **Mandatory MFA.** TOTP (RFC 6238: 6 digits, 30 second step, one step of drift either way, a code cannot be reused). Enrolment by a QR code generated on the server. Ten one-time recovery codes at enrolment, stored hashed. An application admin can reset a user's MFA.
3. **First admin from environment variables.** `TRACKER_ADMIN_USERNAME`, `TRACKER_ADMIN_PASSWORD` and an optional `TRACKER_ADMIN_TOTP_SECRET` create the first application admin when no admin exists. Once an admin exists the variables change nothing. A `make admin-qr` helper prints the enrolment QR code in the terminal.
4. **Application roles** (one per user): admin, user, auditor. Only application admins create projects and manage accounts.
5. **Project and board roles** (per membership): admin, editor, reviewer, auditor. Project admins administer the project and its boards. A board can give a member a different role of editor, reviewer or auditor (never admin). Application auditors are automatic auditors on every project.
6. **Personal API tokens** for Claude (MCP) and for scripts. They replace `TRACKER_TOKEN` everywhere: the API, the MCP server, `.mcp.json`, the UI build, the e2e suite and CI.
7. **Permission checks in services**, so REST, SSE and MCP enforce the same rules. A project a person cannot see is reported as not found.
8. **Audit trail.** Every change records the acting user and whether it came from the UI or from Claude. Sign-ins, failed sign-ins, lockouts, MFA enrolment and resets, token creation and revocation, role and membership changes and account changes are recorded. Nobody can edit or delete activity rows. Auditors can read the activity.
9. **User admin screen** for application admins, **security settings** for each user (password change, MFA status, personal tokens), and **members** in project and board settings.
10. **Migration** of the existing data: the first admin becomes project admin of every existing project, so nothing becomes unreachable.

## Out of scope
- Email in any form: invitations, password reset by email, notifications. (Ticket decision: no email anywhere.)
- Single sign-on (OAuth, OpenID Connect, SAML), passkeys (WebAuthn), SMS codes.
- Self sign-up, teams or groups of users.
- Deleting user accounts. Accounts are disabled, never deleted, so the audit trail keeps its names. Erasure on request is a follow-up.
- IP-based rate limiting or a web application firewall. The per-account lockout is the only throttle in this change.
- Login from outside the home network, and TLS certificate management for the LAN (see O1: plain HTTP stays allowed on the LAN).
- Analytics (TT-009), Roadmap (TT-010) and Canvas (TT-011). They depend on this change; they are not built here.
- Editing or deleting activity rows, and exporting the audit trail.
- A "remember this device" option, trusted devices, or a longer session for some users.
- Per-user custom roles. Only the roles listed above exist.

## Affected software items
| Item | Safety class | How it is affected |
|---|---|---|
| Backend API (`backend/app/api`, `backend/app/services`) | A | New auth, permission and user services; every service takes the acting principal; new endpoints; SSE filtered by visibility. |
| MCP server (`backend/app/mcp_server.py`) | A | Bearer auth by personal token; tools run as the token's user; the shared token check is removed. |
| Frontend (`frontend/`) | A | Sign-in, enrolment and security pages; user admin screen; members in settings; session handling in `api.ts` and `sse.ts`; `VITE_TRACKER_TOKEN` removed. |
| Database (PostgreSQL, `backend/alembic`) | A | New tables; new columns on `activity_log`; append-only trigger; migration 0010 (see design). |
| Configuration and delivery (`.env.example`, compose files, `.mcp.json`, CI, `e2e/`) | A | New secrets (`TRACKER_ADMIN_*`, `TRACKER_SECRET_KEY`); `TRACKER_TOKEN` removed; CI and e2e log in instead of using the shared token. |

## Regulatory impact screen
| Question | Answer | Notes |
|---|---|---|
| Can this change affect patient safety or a clinical output? (ISO 14971) | no | The product is not a medical device and has no clinical output. |
| Does it change how personal or health data is collected, stored, shared or deleted? (GDPR) | yes | Accounts add usernames and sign-in events about people other than the maintainer. No health data. `docs/samd/config.md` lists personal data as "no" today and must be updated (see tasks). No email is collected. |
| Does it touch authentication, authorization, secrets, network exposure or logging? (ISO 27001) | yes | This is the core of the change. Analysed in `risk.md` with the ISO 27001 checklist. |
| Does it create, change or delete a GxP record or its audit trail? (ALCOA+) | yes | The activity log becomes the audit trail of who did what. The project does not declare GxP records, but the audit trail is strengthened and made append-only. |
| Does it add or update third-party software (SOUP)? (IEC 62304) | yes | Four new libraries: argon2-cffi, pyotp, segno, cryptography. Each gets an ADR and a pinned version (see design). |
| Does it change user-facing behavior, labeling or instructions for use? | yes | Sign-in, enrolment, user admin, tokens and members screens; README and setup instructions change; `TRACKER_TOKEN` disappears. |

## Safety impact
Not a medical device. No clinical output, alarm, threshold, unit or displayed measurement is affected. The relevant impact is on security and data integrity, analysed in `risk.md`: unauthorized access to project data, weak or leaked credentials, and gaps or tampering in the audit trail.

## Open questions for G1 (decided; pending maintainer confirmation)
These were not settled by the ticket. They were decided for the overnight build and wait for the maintainer to confirm or change them.

- **O1. Login over the home network (conflict with TT-008). Decided: do not refuse plain HTTP.** The session cookie is httpOnly, SameSite=Lax, and Secure only when the request is HTTPS (scheme or `X-Forwarded-Proto`). Sign-in over plain HTTP on the LAN keeps working and stays the trusted-home-network case documented by TT-008. REQ-TT-007-54 is rewritten accordingly. HTTPS on the LAN is optional and a separate decision.
- **O2. Password rules. Decided: adopt the proposal.** Minimum 12 characters (REQ-TT-007-05); a password set by an admin must be changed at the next sign-in (REQ-TT-007-14).
- **O3. New secret for encryption at rest. Decided: adopt the proposal.** `TRACKER_SECRET_KEY` (32 random bytes, base64), required by the API, never logged (REQ-TT-007-18).
- **O4. Last project admin. Decided: adopt the proposal.** A project always keeps at least one project admin (REQ-TT-007-38).
- **O5. Last application admin. Decided: adopt the proposal.** The last enabled application admin cannot be demoted or disabled (REQ-TT-007-29).
- **O6. Shared end-to-end and CI sign-in. Decided: adopt the proposal.** The end-to-end suite creates a per-run test account through the admin account and disables it in teardown; CI generates the admin credentials per run.

## Dependencies
- Blocks TT-009 (Analytics) and TT-010 (Roadmap): both need the project admin role.
- Blocks TT-011 (Canvas): it needs real users and roles.
- Related to TT-008 (home-network access): see O1.
