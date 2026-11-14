---
title: "Risk analysis: TT-007"
summary: "Risk of TT-007: Password guessing or credential stuffing against an account; Session theft, session fixation or cross-site request.; Sign-in over plain HTTP on the home network and 13 more."
type: "spec"
status: "draft"
tags: ["spec", "tt-007"]
aliases: ["TT-007"]
related: []
updated: 2026-11-03
---

# Risk analysis: TT-007

_One heading per risk. Every risk has a control that links a requirement, or `none (accepted: <reason>)`.

**Scale used here.** The project has no risk management plan, so this change defines a small scale and asks the maintainer to confirm it at G2. Severity: 1 minor (inconvenience, no data exposed), 2 serious (one user's data or work exposed or lost), 3 severe (several users' data or the whole project exposed or altered), 4 critical (full control of the application or its audit trail). Probability over the life of the product: 1 rare, 2 possible, 3 likely, 4 frequent. Risk before mitigation is "not acceptable" when severity times probability is 8 or more.

The product is not a medical device. There is no clinical hazard (ISO 14971 does not apply); the categories below are security, privacy and data integrity.

Checklist used: `checklists.md`, "Security (ISO 27001)" (authentication and authorization, input handling, secrets, logging, exposure, SOUP), "Privacy (GDPR)" and "Data integrity (GxP, ALCOA+)".

### RISK-TT-007-01: Password guessing or credential stuffing against an account
- **Category:** security (ISO 27001)
- **Hazard / threat:** An attacker tries many passwords for a known username, or reuses passwords leaked elsewhere. The username is also learned by telling unknown and known users apart.
- **Sequence of events:** Attacker sends repeated sign-in requests; the api accepts an unlimited number of attempts; a weak password is guessed; the attacker passes the password step and needs only the TOTP code, which the attacker may still lack.
- **Harm:** Account takeover of a user, and through it of the projects that user can see.
- **Severity:** 3  **Probability:** 3  **Risk before mitigation:** not acceptable
- **Control:** REQ-TT-007-11 (lockout after five failed steps), REQ-TT-007-05 (minimum length 12), REQ-TT-007-07 (same answer for unknown users and wrong passwords), REQ-TT-007-04 (Argon2id makes offline guessing expensive)
- **Residual risk:** acceptable. A second factor is required for every account; the lockout bounds online guessing to five attempts per 15 minutes. Remaining risk: an attacker can lock an account on purpose (RISK-TT-007-11).

### RISK-TT-007-02: Session theft, session fixation or cross-site request forgery
- **Category:** security (ISO 27001)
- **Hazard / threat:** A session cookie is read by script (cross-site scripting), sent by another site, or a logged-in user is tricked into a write from another site.
- **Sequence of events:** The cookie is readable by page script or sent cross-site; or a forged form posts a change with the user's cookie.
- **Harm:** Actions performed as the user, including changes to project data and roles.
- **Severity:** 3  **Probability:** 2  **Risk before mitigation:** not acceptable
- **Control:** REQ-TT-007-08 (httpOnly, Secure, SameSite=Strict, hashed 256-bit token), REQ-TT-007-09 (12-hour expiry), REQ-TT-007-46 (CSRF header for writes), REQ-TT-007-10 (sign-out deletes the session)
- **Residual risk:** acceptable. Cross-site scripting is handled by the existing React rendering and markdown rules (outside this change); a bug there could still read the CSRF value from the page. Accepted with this note; monitored in review.

### RISK-TT-007-03: Sign-in over plain HTTP on the home network
- **Category:** security (ISO 27001 exposure)
- **Hazard / threat:** TT-008 publishes the UI on the LAN over plain HTTP. A password and code sent over plain HTTP can be read by another device on the same network; a `Secure` cookie is silently not stored, so sign-in appears to fail.
- **Sequence of events:** A user opens the app from a phone over `http://my-mac.local`; the password is sent in clear text; or the browser drops the cookie and the user is stuck.
- **Harm:** Credentials exposed to other devices on the network; unusable login.
- **Severity:** 3  **Probability:** 2  **Risk before mitigation:** not acceptable
- **Control:** REQ-TT-007-54 (proposal: refuse sign-in over plain HTTP from a non-loopback address; LAN access needs HTTPS, decided at G2, open question O1)
- **Residual risk:** acceptable only when O1 is decided. Until then LAN sign-in is not available, which is the safe default. HTTPS provisioning is out of scope.

### RISK-TT-007-04: Lost or stolen authenticator device, or missing recovery codes
- **Category:** security (ISO 27001 authentication)
- **Hazard / threat:** The user cannot produce a TOTP code. Without recovery codes or an admin reset, the user is locked out; with a copied recovery code, a third party gets in.
- **Sequence of events:** Device lost; recovery codes not saved; or codes stored in plain text and copied.
- **Harm:** Loss of access to the user's work (availability), or account takeover (confidentiality).
- **Severity:** 2  **Probability:** 3  **Risk before mitigation:** not acceptable
- **Control:** REQ-TT-007-21 (ten codes, shown once, hashed), REQ-TT-007-22 (single use), REQ-TT-007-23 (admin MFA reset that also ends sessions)
- **Residual risk:** acceptable. The codes are shown once and the user must store them; an admin reset is the fallback. The maintainer is the only application admin until more users exist.

### RISK-TT-007-05: Replay of a one-time code or a pending sign-in
- **Category:** security (ISO 27001 authentication)
- **Hazard / threat:** A captured TOTP code, recovery code or pending sign-in token is used a second time.
- **Sequence of events:** An attacker observes a code within its 30-second window (plus drift) and submits it; or reuses a pending sign-in cookie.
- **Harm:** Account takeover.
- **Severity:** 3  **Probability:** 2  **Risk before mitigation:** not acceptable
- **Control:** REQ-TT-007-20 (a TOTP step is accepted once), REQ-TT-007-22 (recovery codes once), REQ-TT-007-15 (pending sign-in expires after five minutes and is single use)
- **Residual risk:** acceptable.

### RISK-TT-007-06: Bootstrap secrets in `.env` or a bootstrap variable used to take over the admin account
- **Category:** security (ISO 27001 secrets)
- **Hazard / threat:** The first admin password and TOTP secret live in `.env`. Someone who can read the file has the admin password and secret; or changing `.env` later silently replaces the admin's password.
- **Sequence of events:** Attacker or mistake edits `TRACKER_ADMIN_PASSWORD` and restarts the api; the password of the existing admin is replaced.
- **Harm:** Takeover of the application admin account, which can create users and projects.
- **Severity:** 4  **Probability:** 2  **Risk before mitigation:** not acceptable
- **Control:** REQ-TT-007-01 (bootstrap only when no admin exists), REQ-TT-007-02 (existing admin unchanged), REQ-TT-007-03 (refuse empty or weak bootstrap password; warning without value), REQ-TT-007-24 (TOTP secret confirmed at creation, never displayed), REQ-TT-007-25 (`make admin-qr` stores nothing)
- **Residual risk:** acceptable. `.env` is git-ignored and stays on the maintainer's machine. Anyone with read access to `.env` on that machine is trusted by design; the env values are not needed after bootstrap and may be removed from `.env`. Recommendation for the maintainer, recorded here and not a requirement: remove the bootstrap password from `.env` once the admin has signed in.

### RISK-TT-007-07: Secrets leaking into the database, logs, responses or the repository
- **Category:** security (ISO 27001 secrets and logging)
- **Hazard / threat:** Passwords, TOTP secrets, recovery codes, session values or personal tokens are written in clear text to the database, a log line, an error message, the activity log or a committed file. The TOTP key itself (`TRACKER_SECRET_KEY`) is leaked or left at its placeholder.
- **Sequence of events:** A debug log prints a request body; an exception message includes a secret; a seed script commits a token; a default key is used in production.
- **Harm:** Account takeover; decryption of all TOTP secrets if the key leaks with the database.
- **Severity:** 4  **Probability:** 2  **Risk before mitigation:** not acceptable
- **Control:** REQ-TT-007-04 (Argon2id only), REQ-TT-007-18 (encryption at rest with a key from the environment; refuse to start with the placeholder; the key is not printed), REQ-TT-007-43 (tokens shown once, hashed), REQ-TT-007-50 (no secrets in the activity log; a test searches the payloads), REQ-TT-007-47 (no shared token left in tracked files, checked by a test)
- **Residual risk:** acceptable. A key in `.env` and the database in the same Docker volume are on the same machine; that is the trust boundary of a single-user local app. Accepted with this note.

### RISK-TT-007-08: Missing server-side check lets a user reach another project or a forbidden action
- **Category:** security (ISO 27001 authorization)
- **Hazard / threat:** A new or changed route, MCP tool or service skips the permission check, or a check is done in the UI only. Ids are guessable (sequential task numbers and project ids).
- **Sequence of events:** A user calls an endpoint directly, or uses a search that ignores the project filter.
- **Harm:** Read or change of projects the user is not a member of; privilege escalation to project admin.
- **Severity:** 3  **Probability:** 3  **Risk before mitigation:** not acceptable
- **Control:** REQ-TT-007-41 (principal passed to services; checks in services; a test lists the functions), REQ-TT-007-48 (default deny for `/api`, enforced by a route inventory test), REQ-TT-007-39 (invisible projects answer as not found, so ids cannot be probed), REQ-TT-007-31 to REQ-TT-007-37 (role rules, each with tests per role)
- **Residual risk:** acceptable once the route inventory test and the per-role tests pass in CI. Each new route after this change must be added to the same test by the author.

### RISK-TT-007-09: Stolen personal token gives full access without MFA
- **Category:** security (ISO 27001 authentication)
- **Hazard / threat:** A personal token (in `.mcp.json`, a shell history, a log or a chat transcript) is copied. Tokens do not need a TOTP code, so the second factor does not protect them. A token in a URL would be written to access logs and browser history.
- **Sequence of events:** Token copied from a file or pasted in a session; used from any machine until revoked or expired.
- **Harm:** Everything the user can do, including changes recorded as that user.
- **Severity:** 3  **Probability:** 2  **Risk before mitigation:** not acceptable
- **Control:** REQ-TT-007-43 (shown once, hashed, revocable, optional expiry; created only from a signed-in session with MFA), REQ-TT-007-44 (401 for revoked, expired or disabled tokens), REQ-TT-007-45 (never in a URL, so not in access logs), REQ-TT-007-47 (no shared token left)
- **Residual risk:** acceptable with the user's control of revocation and expiry. Not controlled: token use from a compromised machine; the user must revoke the token. Recorded here; a default expiry for tokens is open for G2 (not a requirement).

### RISK-TT-007-10: Audit trail tampered with, incomplete or wrongly attributed
- **Category:** data integrity (GxP ALCOA+)
- **Hazard / threat:** An activity row is edited or deleted; a change is recorded without a user, or with the wrong user (for example the shared default user); a security event is not recorded.
- **Sequence of events:** A code path writes activity without the principal; a bulk delete removes history; an application path updates rows.
- **Harm:** The record cannot show who did what, which weakens accountability and any later review.
- **Severity:** 2  **Probability:** 3  **Risk before mitigation:** not acceptable
- **Control:** REQ-TT-007-49 (acting user on every change), REQ-TT-007-50 (security events recorded), REQ-TT-007-51 (no update or delete path; trigger in the database), REQ-TT-007-52 (read access for auditors)
- **Residual risk:** acceptable against the application. A database administrator with the owner role can still alter rows; this is accepted for a single-user local deployment and is noted for any future hosted deployment.

### RISK-TT-007-11: Lockout used to deny a user access
- **Category:** security (availability)
- **Hazard / threat:** An attacker deliberately fails sign-in for a known username to lock the owner out for 15 minutes at a time.
- **Sequence of events:** Repeated wrong attempts every 15 minutes.
- **Harm:** Temporary loss of access for the user (availability), not data exposure.
- **Severity:** 1  **Probability:** 2  **Risk before mitigation:** acceptable
- **Control:** REQ-TT-007-11 (the lockout is the control against guessing; it is also the cause of this risk)
- **Residual risk:** acceptable: the attack needs a known username, is visible in the audit trail (REQ-TT-007-50), and the app is reachable only from the home network (see RISK-TT-007-03). No IP-based limiting is added (out of scope).

### RISK-TT-007-12: Lock-out of all administrators or an orphaned project
- **Category:** security (availability, authorization)
- **Hazard / threat:** The last application admin is disabled or demoted, or the last project admin is removed, so nobody can manage accounts or the project.
- **Sequence of events:** An admin removes themselves; a disabled account was the only one with access.
- **Harm:** The project or the application cannot be administered without database access.
- **Severity:** 2  **Probability:** 2  **Risk before mitigation:** not acceptable
- **Control:** REQ-TT-007-29 (last application admin protected; proposal), REQ-TT-007-38 (last project admin protected; proposal)
- **Residual risk:** acceptable. Recovery with database access is still possible and is not a feature.

### RISK-TT-007-13: Live updates reveal changes to projects the user cannot see
- **Category:** security (ISO 27001 authorization)
- **Hazard / threat:** The event stream sends events for all projects to every connected user; task titles and moves become visible to people not in the project.
- **Sequence of events:** A subscriber stays connected after its access ended, or events are published without a project filter.
- **Harm:** Disclosure of project content and structure.
- **Severity:** 2  **Probability:** 3  **Risk before mitigation:** not acceptable
- **Control:** REQ-TT-007-40 (per-subscriber visibility check at delivery)
- **Residual risk:** acceptable. Cost: one visibility check per delivered event; acceptable for the expected load (one user with a few tabs and a few members per project). Recorded for performance review.

### RISK-TT-007-14: Migration breaks access or loses history
- **Category:** data integrity (GxP ALCOA+) and availability
- **Hazard / threat:** The migration fails halfway, the first admin is not created before the old data is needed, or existing activity rows are rewritten.
- **Sequence of events:** A column is added with a backfill that changes old `actor` values; startup order creates the admin after the membership check.
- **Harm:** Loss of history attribution, or a project nobody can open after the change.
- **Severity:** 2  **Probability:** 2  **Risk before mitigation:** not acceptable
- **Control:** REQ-TT-007-42 (first admin becomes project admin of all existing projects), REQ-TT-007-53 (old rows unchanged, checksum test), plus the migration plan in `design.md` (`pg_dump` first, rehearsal on a restored copy, `alembic check`)
- **Residual risk:** acceptable.

### RISK-TT-007-15: Vulnerable or unmaintained third-party library
- **Category:** security (ISO 27001 SOUP)
- **Hazard / threat:** One of the four new libraries (argon2-cffi, pyotp, segno, cryptography) has a known vulnerability, or is updated silently to a version with different behaviour.
- **Sequence of events:** A version range resolves to a new release during a rebuild.
- **Harm:** Weakened hashing or encryption, or a changed TOTP behaviour that locks users out.
- **Severity:** 3  **Probability:** 2  **Risk before mitigation:** not acceptable
- **Control:** REQ-TT-007-55 (exact versions in the lock file; listed in the SOUP table of `design.md`). Each library gets an ADR (titles in `design.md`).
- **Residual risk:** acceptable. Version updates are reviewed like any other change; the SOUP table is updated with them. The exact versions are chosen at G3, not in this spec.

### RISK-TT-007-16: Personal data about other people is collected without a documented basis
- **Category:** privacy (GDPR)
- **Hazard / threat:** Accounts add usernames and sign-in history about people other than the maintainer. The project's data register (`config.md`) still says the data is not personal data.
- **Sequence of events:** Accounts are created for other people without the register or the notice being updated.
- **Harm:** Non-compliance with transparency and record-keeping duties; wrong handling on a later erasure request.
- **Severity:** 2  **Probability:** 2  **Risk before mitigation:** not acceptable
- **Control:** REQ-TT-007-13 (no email or other contact data is collected; the only personal fields are the username and the sign-in and change history), REQ-TT-007-50 (no secrets in the history). Also a task in `tasks.md`: update the data categories in `docs/samd/config.md` and the README before the first account for another person is created.
- **Residual risk:** acceptable for the single-maintainer use. The lawful basis for accounts of other people is not analysed here and must be decided by the maintainer before a second person is added. Not a DPIA trigger at this scale, but to be confirmed at G2.

## Privacy screen (GDPR)
- **Personal data processed:** username; display name (optional, entered by the user or the admin); sign-in, failed sign-in, lockout and change events with time and acting user; personal token names. No email, no phone number, no health data. Client IP addresses are not stored by this change (they may appear in the web server's own access log, outside this change).
- **Lawful basis / special-category condition:** not applicable to health data (none processed). For accounts of other people, the basis is for the maintainer to decide before adding them (see RISK-TT-007-16). Not invented here.
- **DPIA needed or updated:** no, for a single-maintainer local deployment with no health data and no large-scale processing. To be re-checked before any use by more than a small known group.
- **Data minimization:** the change stores only what the requirements need. No email (REQ-TT-007-13). Activity payloads hold no secrets (REQ-TT-007-50).
- **Retention and erasure:** accounts are disabled, not deleted (scope, out of scope). An erasure request is not supported by this change; the trade-off is recorded in `scope.md` and is a follow-up.

## Security checklist (ISO 27001) answers
| Checklist question | Answer | Where |
|---|---|---|
| Authentication and authorization: who can call the new behaviour, and is it checked server-side? | Every `/api` route needs authentication by default; permissions are checked in services with the principal. | REQ-TT-007-41, REQ-TT-007-48 |
| Input handling: injection, deserialization, path traversal, uploads | Usernames and codes are validated by schema (length, character set, six digits). No file upload. Existing SQL access is through SQLAlchemy parameters. | REQ-TT-007-05, REQ-TT-007-19 (validation); no new upload path |
| Secrets: none in code, config or logs; loaded from the approved store | Passwords and tokens hashed; TOTP secrets encrypted; keys and bootstrap values only from `.env` (git-ignored). | REQ-TT-007-04, -18, -43, -47 |
| Logging: security events logged; personal data not | Security events logged; no secrets; usernames are logged as the actor. | REQ-TT-007-50 |
| Exposure: new endpoints, ports, outbound calls, third-party services | New endpoints listed in `design.md`. No outbound calls; QR codes generated locally; no email. Plain-HTTP LAN sign-in refused. | REQ-TT-007-17, -54 |
| Dependencies (SOUP): vulnerabilities, maintenance, licence | Four libraries, exact pins, one ADR each, SOUP table. Licences to be checked at G3 (all four are expected to be permissive). | REQ-TT-007-55 |

## Summary
| Risk | Category | Control requirements | Residual |
|---|---|---|---|
| RISK-TT-007-01 | security | 11, 05, 07, 04 | acceptable |
| RISK-TT-007-02 | security | 08, 09, 46, 10 | acceptable (note) |
| RISK-TT-007-03 | security | 54 (proposal O1) | acceptable only after O1 |
| RISK-TT-007-04 | security | 21, 22, 23 | acceptable |
| RISK-TT-007-05 | security | 20, 22, 15 | acceptable |
| RISK-TT-007-06 | security | 01, 02, 03, 24, 25 | acceptable |
| RISK-TT-007-07 | security | 04, 18, 43, 50, 47 | acceptable (note) |
| RISK-TT-007-08 | security | 41, 48, 39, 31-37 | acceptable after tests |
| RISK-TT-007-09 | security | 43, 44, 45, 47 | acceptable |
| RISK-TT-007-10 | data integrity | 49, 50, 51, 52 | acceptable (note) |
| RISK-TT-007-11 | availability | 11 | acceptable |
| RISK-TT-007-12 | availability | 29, 38 | acceptable |
| RISK-TT-007-13 | security | 40 | acceptable |
| RISK-TT-007-14 | data integrity | 42, 53 | acceptable |
| RISK-TT-007-15 | security (SOUP) | 55 | acceptable |
| RISK-TT-007-16 | privacy | 13, 50 | acceptable after G2 decision |
