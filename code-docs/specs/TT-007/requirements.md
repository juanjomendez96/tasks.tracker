---
title: "Requirements: TT-007"
summary: "Requirements of TT-007: Create the first application admin from the environment; Leave an existing admin unchanged; Refuse a weak bootstrap password and 52 more."
type: "spec"
status: "draft"
tags: ["spec", "tt-007"]
aliases: ["TT-007"]
related: []
updated: 2026-11-03
---

# Requirements: TT-007

_One heading per requirement. Ids are `REQ-TT-007-NN` and never reused. EARS wording ("shall"). "The api" means the FastAPI backend, including the MCP endpoint. "Principal" means the authenticated user and channel for one request (see design). Requirements marked **(proposal)** come from an open question in `scope.md`; they are decided for the build and pending maintainer confirmation._

Source key: `scope:` a decision or item in the ticket; `RISK-TT-007-NN` a control for that risk.

## Accounts, passwords and sessions (slice 1)

### REQ-TT-007-01: Create the first application admin from the environment
- **Statement:** WHEN the api starts and no application admin exists AND `TRACKER_ADMIN_USERNAME` and `TRACKER_ADMIN_PASSWORD` are set, the api shall create an enabled application admin with that username and password.
- **Type:** security
- **Source:** scope: first admin from environment variables; RISK-TT-007-06
- **Acceptance criteria:**
  - After a fresh migration and a start, `alice.example` (as set in the test environment) can be found as an application admin with `enabled` status.
  - The password is stored only as an Argon2id hash.

### REQ-TT-007-02: Leave an existing admin unchanged
- **Statement:** WHILE an application admin exists, the api shall ignore `TRACKER_ADMIN_USERNAME`, `TRACKER_ADMIN_PASSWORD` and `TRACKER_ADMIN_TOTP_SECRET`, and shall not change any account at startup.
- **Type:** security
- **Source:** scope: changing `.env` never silently changes an account; RISK-TT-007-06
- **Acceptance criteria:**
  - With an admin present and different variables set, the password hash and the TOTP credential are byte-identical after start.
  - No log line is written that names the variables' values.

### REQ-TT-007-03: Refuse a weak bootstrap password
- **Statement:** IF no application admin exists AND `TRACKER_ADMIN_PASSWORD` is empty or shorter than the minimum password length, THEN the api shall create no account and shall write a warning that names the variable but not its value.
- **Type:** security
- **Source:** RISK-TT-007-06; scope: the bootstrap password is a long random string
- **Acceptance criteria:**
  - With an empty password, no `users` row is created and the start-up log contains the warning.
  - The warning does not contain the value of any `TRACKER_ADMIN_*` variable.

### REQ-TT-007-04: Hash passwords with Argon2id
- **Statement:** The api shall store every password only as an Argon2id hash, and shall never write a password in plain text to the database, a log, a response or an error message.
- **Type:** security
- **Source:** scope: passwords hashed with Argon2; RISK-TT-007-01, RISK-TT-007-07
- **Acceptance criteria:**
  - The stored value starts with `$argon2id$`.
  - A test that signs in with a wrong password finds the password string in no log record and no response body.

### REQ-TT-007-05: Enforce a minimum password length (proposal)
- **Statement:** IF a new password is shorter than 12 characters, THEN the api shall refuse it with HTTP 422 and shall store nothing.
- **Type:** security
- **Source:** open question O2; RISK-TT-007-01
- **Acceptance criteria:**
  - A 11-character password is refused on bootstrap, on user creation and on password change.
  - A 12-character password is accepted.

### REQ-TT-007-06: Pending state after the password step
- **Statement:** WHEN a user submits a correct username and password for an enabled account that has a confirmed TOTP credential, the api shall create no session and shall return a pending sign-in that requires a current TOTP code or a recovery code.
- **Type:** security
- **Source:** scope: username and password, then the TOTP code
- **Acceptance criteria:**
  - The response contains no session cookie and the state `totp_required`.
  - The pending sign-in is stored hashed and is bound to the user.

### REQ-TT-007-07: Same failure for unknown users and wrong passwords
- **Statement:** IF the username is unknown or the password is wrong, THEN the api shall return the same HTTP status, the same message and a response time that does not reveal whether the username exists.
- **Type:** security
- **Source:** RISK-TT-007-01 (username enumeration)
- **Acceptance criteria:**
  - An unknown username and a wrong password return identical bodies and status 401.
  - For an unknown username the api still runs one Argon2 verification against a dummy hash.

### REQ-TT-007-08: Cookie sessions with a hashed token and safe cookie flags
- **Statement:** WHEN a sign-in completes, the api shall create a session with a random token of at least 256 bits, store only its SHA-256 hash, and send it as a cookie with the attributes `HttpOnly`, `SameSite=Lax` and `Path=/`, and with `Secure` WHEN the request is HTTPS (scheme or `X-Forwarded-Proto`).
- **Type:** security
- **Source:** scope: httpOnly, SameSite session cookies, Secure over HTTPS (O1); RISK-TT-007-02
- **Acceptance criteria:**
  - The `sessions` table holds no value that can be used as a cookie.
  - Over HTTPS the `Set-Cookie` header contains `HttpOnly`, `Secure`, `SameSite=Lax` and `Path=/`; over plain HTTP it has no `Secure`.

### REQ-TT-007-09: Sessions expire 12 hours after they are created
- **Statement:** The api shall reject a session 12 hours after it was created, whatever its activity, and shall delete it.
- **Type:** security
- **Source:** scope: sessions last 12 hours; RISK-TT-007-02
- **Acceptance criteria:**
  - A session 12 hours and 1 second old is refused with 401 (tested with a fixed clock).
  - A session 11 hours and 59 minutes old is accepted.

### REQ-TT-007-10: Sign-out deletes the session
- **Statement:** WHEN a signed-in user calls sign-out, the api shall delete that session and clear the cookie.
- **Type:** security
- **Source:** scope: expiry and sign-out
- **Acceptance criteria:**
  - After sign-out the old cookie is refused with 401.
  - The `sessions` row no longer exists.

### REQ-TT-007-11: Lock an account after five failed sign-in steps
- **Statement:** IF an account has five consecutive failed sign-in steps (wrong password, wrong or reused code), THEN the api shall refuse every sign-in to that account for 15 minutes, including with the correct password, and shall record a `auth.locked` event. A successful sign-in shall reset the count.
- **Type:** security
- **Source:** scope: five failed sign-ins lock the account for 15 minutes; RISK-TT-007-01, RISK-TT-007-11
- **Acceptance criteria:**
  - The sixth attempt with the correct password within 15 minutes is refused.
  - At 15 minutes and one second the correct password and a valid code succeed.
  - Concurrent wrong attempts cannot exceed five steps (the counter is updated under a row lock).

### REQ-TT-007-12: Disabled users cannot sign in, and disabling revokes access
- **Statement:** WHEN an application admin disables an account, the api shall delete all its sessions, revoke all its personal tokens and refuse every later sign-in and token use for that account.
- **Type:** security
- **Source:** scope: create and disable users (admin role)
- **Acceptance criteria:**
  - An open session and a personal token of the disabled user are refused with 401 on the next request.
  - Sign-in with the correct password and code returns the same refusal as a wrong password.

### REQ-TT-007-13: No email address anywhere
- **Statement:** The api shall have no column, field, request parameter or outgoing message that holds or sends an email address.
- **Type:** privacy
- **Source:** scope: no email anywhere; RISK-TT-007-16
- **Acceptance criteria:**
  - The `users` model has no email column, and the OpenAPI schema for user endpoints has no email property.
  - The test suite sends no mail; no SMTP client is imported.

### REQ-TT-007-14: Passwords set by an admin must be changed at the next sign-in (proposal)
- **Statement:** WHEN an application admin creates an account or resets a password, the api shall mark the account `must_change_password`, and WHILE that mark is set, the api shall allow only the password change and sign-out.
- **Type:** security
- **Source:** open question O2 (no email, so the admin sets a temporary password out of band); RISK-TT-007-01
- **Acceptance criteria:**
  - A new user who signs in with the temporary password can call only the password change and sign-out (other API calls get 403).
  - After the change the mark is cleared and the old temporary password is refused.

### REQ-TT-007-15: Pending sign-ins are short-lived and single-use
- **Statement:** The api shall expire a pending sign-in five minutes after it was created and shall accept it for one completion only.
- **Type:** security
- **Source:** RISK-TT-007-05 (replay)
- **Acceptance criteria:**
  - A pending sign-in used once cannot be used again (second attempt 401).
  - A pending sign-in older than five minutes is refused.

## Mandatory MFA (slice 2)

### REQ-TT-007-16: No session without a confirmed TOTP credential
- **Statement:** IF an account has no confirmed TOTP credential, THEN the api shall create no session, and shall allow only the enrolment steps for that pending sign-in.
- **Type:** security
- **Source:** scope: MFA is mandatory for every account
- **Acceptance criteria:**
  - Calling `GET /api/projects` with a pending-sign-in cookie returns 401.
  - A password-only sign-in for an unenrolled account returns the state `enrol_required`, not a session.

### REQ-TT-007-17: Enrolment shows a server-generated QR code
- **Statement:** WHEN a user with a pending sign-in and no confirmed TOTP credential starts enrolment, the api shall create a TOTP secret and return an `otpauth://totp/` URI and an inline SVG QR code of that URI, generated on the server.
- **Type:** security
- **Source:** scope: QR code to scan with any authenticator app; QR codes generated on the server; RISK-TT-007-07
- **Acceptance criteria:**
  - The SVG is produced by the server; the page makes no request to any other host for it.
  - Starting enrolment twice before confirming replaces the unconfirmed secret.

### REQ-TT-007-18: Encrypt TOTP secrets with a key from the environment
- **Statement:** The api shall store every TOTP secret encrypted with an authenticated cipher using the key in `TRACKER_SECRET_KEY`, and IF that key is missing or is the example placeholder, THEN the api shall refuse to start.
- **Type:** security
- **Source:** scope: TOTP secrets encrypted at rest; open question O3; RISK-TT-007-07
- **Acceptance criteria:**
  - The `totp_credentials` row contains no value that decodes as the base32 secret.
  - Starting with the key unset or set to the placeholder exits with a clear message that does not print the key.

### REQ-TT-007-19: Verify TOTP codes per RFC 6238 with a one-step window
- **Statement:** WHEN a user submits a six-digit code, the api shall accept it only if it matches the TOTP of the current 30-second step or of the step before or after it.
- **Type:** security
- **Source:** scope: 6 digits, 30 s step, ±1 step of drift
- **Acceptance criteria:**
  - The RFC 6238 SHA-1 test vector for time 59 (secret `12345678901234567890`, code `287082`) is accepted at that time.
  - A code from two steps away is refused.

### REQ-TT-007-20: A TOTP code cannot be used twice
- **Statement:** IF a TOTP code's time step is not later than the last step accepted for that credential, THEN the api shall refuse the code.
- **Type:** security
- **Source:** scope: a code cannot be reused; RISK-TT-007-05
- **Acceptance criteria:**
  - Submitting the same valid code twice: the first succeeds, the second is refused.
  - A code from an earlier step than the last accepted one is refused.

### REQ-TT-007-21: Ten recovery codes at enrolment, stored hashed
- **Statement:** WHEN a user confirms TOTP enrolment, the api shall create ten single-use recovery codes, show them once in the response, and store only their hashes; WHEN a user re-enrols, the api shall delete all previous recovery codes.
- **Type:** security
- **Source:** scope: 10 one-time recovery codes, shown once, stored hashed; RISK-TT-007-04
- **Acceptance criteria:**
  - Exactly ten codes are returned; the `recovery_codes` table holds ten hashes and no plain code.
  - After re-enrolment, the old codes are refused.

### REQ-TT-007-22: A recovery code works once, in place of a TOTP code
- **Statement:** WHEN a pending sign-in is completed with an unused recovery code, the api shall create a session and mark that code used; IF the code was already used, THEN the api shall refuse it.
- **Type:** security
- **Source:** scope: recovery without email; RISK-TT-007-04, RISK-TT-007-05
- **Acceptance criteria:**
  - A recovery code signs in once; the second attempt with the same code is refused.
  - A failed recovery code attempt counts toward the lockout (REQ-TT-007-11).

### REQ-TT-007-23: An admin resets a user's MFA
- **Statement:** WHEN an application admin resets a user's MFA, the api shall delete that user's TOTP credential, recovery codes and sessions, so that the user's next sign-in starts enrolment.
- **Type:** security
- **Source:** scope: an app admin can reset a user's MFA; RISK-TT-007-04
- **Acceptance criteria:**
  - After the reset, the user's old session is refused and the next password step returns `enrol_required`.
  - The reset is recorded as a `auth.mfa_reset` event naming the admin and the user.

### REQ-TT-007-24: Bootstrap TOTP secret is confirmed at creation
- **Statement:** WHEN the api creates the first admin AND `TRACKER_ADMIN_TOTP_SECRET` is set, the api shall store that secret encrypted as a confirmed TOTP credential, so that the first sign-in asks only for a code.
- **Type:** security
- **Source:** scope: so the authenticator app can be set up in advance; RISK-TT-007-06
- **Acceptance criteria:**
  - With the variable set, the first sign-in after a fresh start returns `totp_required`, not `enrol_required`.
  - With the variable empty, the first sign-in returns `enrol_required`.

### REQ-TT-007-25: Print the enrolment QR code from the environment secret
- **Statement:** WHEN the maintainer runs `make admin-qr`, the tool shall print a QR code for the `TRACKER_ADMIN_TOTP_SECRET` value in the terminal, and shall store and log nothing.
- **Type:** security
- **Source:** scope: `make admin-qr`
- **Acceptance criteria:**
  - The printed output decodes to the `otpauth://` URI of the environment secret (checked in a test with the QR decoder).
  - The tool writes no file and makes no database change.

## Application roles and user administration (slice 3)

### REQ-TT-007-26: One application role per user
- **Statement:** The api shall give every user exactly one application role, `admin`, `user` or `auditor`.
- **Type:** security
- **Source:** scope: application roles (one per user)
- **Acceptance criteria:**
  - Creating a user without a role gives `user`.
  - A role value outside the three is refused with 422.

### REQ-TT-007-27: Only application admins manage accounts
- **Statement:** IF a caller who is not an application admin calls a user administration endpoint (create, change role, disable, reset password, reset MFA), THEN the api shall refuse the call with 403.
- **Type:** security
- **Source:** scope: admin manages access to the application
- **Acceptance criteria:**
  - Each of the five endpoints returns 403 for a `user` and for an `auditor`.
  - Each returns success for an `admin`.

### REQ-TT-007-28: Only application admins create projects
- **Statement:** IF a caller who is not an application admin creates a project, THEN the api shall refuse with 403; WHEN an application admin creates a project, the api shall require the username of the project's first project admin and make that user project admin.
- **Type:** security
- **Source:** scope and decision: only application admins create projects and name the first project admin
- **Acceptance criteria:**
  - A `user` posting to `/api/projects` gets 403 and no project is created.
  - An admin's request without a first project admin is refused with 422.

### REQ-TT-007-29: The last application admin cannot be demoted or disabled (proposal)
- **Statement:** IF a change would leave no enabled application admin, THEN the api shall refuse the change with 422.
- **Type:** security
- **Source:** open question O5; RISK-TT-007-12
- **Acceptance criteria:**
  - With one admin, demoting or disabling that admin is refused.
  - With two admins, demoting one succeeds.

### REQ-TT-007-30: The user admin screen is for application admins only
- **Statement:** WHERE the signed-in user is an application admin, the UI shall show the user administration screen; for every other user the UI shall not show it and shall not link to it.
- **Type:** security
- **Source:** scope: user admin screen; usability
- **Acceptance criteria:**
  - An admin sees the screen and can create a user, change a role, disable a user, reset a password and reset MFA.
  - A `user` opening the screen's URL is redirected away.

## Project and board roles (slice 4)

### REQ-TT-007-31: Project memberships and who may manage them
- **Statement:** The api shall store one project membership per user and project, with the role `admin`, `editor`, `reviewer` or `auditor`, and shall allow only project admins to add, change or remove memberships of that project.
- **Type:** security
- **Source:** scope: project roles (per membership); RISK-TT-007-08
- **Acceptance criteria:**
  - An editor calling the membership endpoint gets 403.
  - A second membership row for the same user and project is refused by the database.

### REQ-TT-007-32: Project admins administer the project and its boards
- **Statement:** WHERE a user is a project admin of a project, the api shall allow that user to create, change and delete boards, columns and custom fields, and to change project settings; IF an editor or reviewer attempts any of these, THEN the api shall refuse with 403.
- **Type:** security
- **Source:** scope: project admin role
- **Acceptance criteria:**
  - A project admin deletes a column with `move_to` and succeeds; an editor gets 403.
  - Project settings and field definitions can be changed only by the project admin.

### REQ-TT-007-33: Editors change task content
- **Statement:** WHERE a user is an editor of a project (or an editor on the board), the api shall allow that user to create, edit, move and delete tasks, ideas, subtasks, links, comments and pull requests of that project.
- **Type:** functional
- **Source:** scope: editor role
- **Acceptance criteria:**
  - An editor completes each listed action; each is recorded with the editor as actor (REQ-TT-007-49).

### REQ-TT-007-34: Reviewers read and comment only
- **Statement:** WHERE a user is a reviewer of a project (or on the board), the api shall allow that user to read everything in it and to add comments, and IF that user tries to create, edit, move or delete a task, THEN the api shall refuse with 403.
- **Type:** security
- **Source:** scope and decision: reviewers only read and comment
- **Acceptance criteria:**
  - A reviewer adds a comment (201).
  - A reviewer's task create, edit, move and delete calls each return 403 and change no row.

### REQ-TT-007-35: Project auditors read only
- **Statement:** WHERE a user is an auditor of a project, the api shall allow that user to read everything in it, including the history, and IF that user attempts any write, including a comment, THEN the api shall refuse with 403.
- **Type:** security
- **Source:** scope: auditor role; RISK-TT-007-10
- **Acceptance criteria:**
  - An auditor reads a task's activity; a comment attempt returns 403.
  - No row changes after any refused call.

### REQ-TT-007-36: Application auditors are auditors of every project
- **Statement:** WHILE a user has the application role `auditor`, the api shall treat that user as a project auditor of every project, including projects created later, without a stored membership row; WHEN the application role is removed, that access shall end on the next request.
- **Type:** security
- **Source:** scope and decision: automatic project auditor access
- **Acceptance criteria:**
  - A project created after the user became an auditor is readable by that user with no membership row.
  - After the role changes to `user`, the same request returns 404.

### REQ-TT-007-37: Board roles override the project role on one board
- **Statement:** WHEN a project admin gives a member a board role, the api shall apply that role to that board only, in place of the project role; IF the board role is `admin`, THEN the api shall refuse with 422.
- **Type:** security
- **Source:** scope: board roles limited to editor, reviewer or auditor; decision: board roles can differ
- **Acceptance criteria:**
  - A project reviewer with a board editor role can edit tasks on that board and cannot on another board of the project.
  - A board membership with role `admin` is refused.

### REQ-TT-007-38: Every project keeps at least one project admin (proposal)
- **Superseded (2026-11-03):** by REQ-TT-026-03, approved by the maintainer at TT-026 G2 (D2): a project may have no admin. Its test now checks the new rule.
- **Statement:** IF a membership change would leave a project with no project admin, THEN the api shall refuse the change with 422.
- **Type:** security
- **Source:** open question O4; RISK-TT-007-12
- **Acceptance criteria:**
  - Removing or demoting the only project admin is refused.
  - With two project admins, demoting one succeeds.

### REQ-TT-007-39: Projects a user cannot see do not exist for that user
- **Statement:** IF a caller has no membership of a project and is not an application auditor of it, THEN the api and the MCP tools shall answer as if the project does not exist, with HTTP 404 or the MCP not-found error, including for application admins.
- **Type:** security
- **Source:** scope: nobody sees a project they are not a member of; RISK-TT-007-08
- **Acceptance criteria:**
  - An application admin with no membership gets 404 for the project, its boards, tasks and search results.
  - The same request by a member succeeds; the response for a non-existent id is identical to the one for a project the caller cannot see.

### REQ-TT-007-40: Live updates reach only visible projects
- **Statement:** WHEN the api delivers a live event to a subscriber, the api shall deliver it only if the subscriber can see the event's project at that moment, and shall stop delivering a project's events once the subscriber loses access.
- **Type:** security
- **Source:** scope: SSE only sends events for projects the user can see; RISK-TT-007-13
- **Acceptance criteria:**
  - A subscriber with no access to project B receives no event with project B's id; a subscriber with access receives them.
  - After a membership is removed, the next event for that project is not delivered to the former member.

### REQ-TT-007-41: Services decide access, with the principal passed in
- **Statement:** The api shall pass the acting principal to every service function that reads or writes project data, and the permission check shall run in the service layer; routers and MCP tools shall call services and shall not decide access themselves.
- **Type:** security
- **Source:** scope: permission checks in services; AGENTS.md (logic in services); RISK-TT-007-08
- **Acceptance criteria:**
  - A static check fails the build if a service function that touches project tables has no `principal` parameter (test lists the functions).
  - The MCP tools and REST routes return the same result for the same principal (parametrised test).

### REQ-TT-007-42: Existing projects get the first admin as project admin
- **Statement:** WHEN the api creates the first application admin, the api shall add that admin as project admin of every project that exists at that moment and that the admin is not already a member of.
- **Type:** functional
- **Source:** scope: migration; decision: the maintainer becomes project admin of every existing project
- **Acceptance criteria:**
  - On a database with two projects and no users, the first start after the migration gives the admin the project admin role on both.
  - A second start adds nothing.

## Personal API tokens and MCP (slice 5)

### REQ-TT-007-43: Users create personal API tokens
- **Statement:** WHEN a signed-in user creates a personal API token, the api shall show the token once, store only its SHA-256 hash, accept an optional expiry date, and let the user list and revoke it; the api shall refuse token creation that is authenticated by a personal token.
- **Type:** security
- **Source:** scope: personal API tokens, shown once, hashed, revocable, optional expiry
- **Acceptance criteria:**
  - The token value is absent from every later response and from the database.
  - A token authenticated request to `POST /api/tokens` returns 403.

### REQ-TT-007-44: A personal token acts as its user
- **Statement:** WHEN a request carries an `Authorization: Bearer` header with a valid personal token, the api shall act as the token's user with that user's roles, on the REST API and on the MCP endpoint; IF the token is unknown, expired, revoked or belongs to a disabled user, THEN the api shall answer 401.
- **Type:** security
- **Source:** scope: Claude uses a personal token and acts with that user's roles; RISK-TT-007-09
- **Acceptance criteria:**
  - A token of an `editor` can create a task; the same token cannot create a project (403).
  - An expired token, a revoked token and a token of a disabled user each return 401 on `/api/projects` and on `/mcp`.

### REQ-TT-007-45: Tokens are never accepted in the URL
- **Statement:** The api shall accept a personal token and a session only in the `Authorization` header or the session cookie, and IF a token is passed as a query parameter, THEN the api shall ignore it and answer 401.
- **Type:** security
- **Source:** RISK-TT-007-09 (tokens in logs and history); the event stream uses the session cookie
- **Acceptance criteria:**
  - `GET /api/events?token=<valid token>` returns 401.
  - `GET /api/events` with a valid session cookie streams normally.

### REQ-TT-007-46: Cookie sessions need a CSRF header for writes
- **Statement:** WHEN a request authenticated by session cookie uses a method other than GET, HEAD or OPTIONS, THEN the api shall require an `X-CSRF-Token` header whose value matches the session's CSRF secret, and shall answer 403 otherwise. Requests authenticated by a personal token are not subject to this rule.
- **Type:** security
- **Source:** cookie sessions with SameSite=Strict still need a second check (defence in depth); RISK-TT-007-02
- **Acceptance criteria:**
  - A `PATCH /api/tasks/{id}` with the cookie and no header returns 403 and changes nothing.
  - The same request with the correct header succeeds.

### REQ-TT-007-47: Remove the shared token everywhere
- **Statement:** The repository, the build and the runtime shall not use `TRACKER_TOKEN` or `VITE_TRACKER_TOKEN`: not in the api settings, the compose files, the frontend build, `.mcp.json`, the CI workflow, the e2e helpers, the documentation or `.env.example`.
- **Type:** security
- **Source:** scope: replaces TRACKER_TOKEN; RISK-TT-007-09
- **Acceptance criteria:**
  - A test searches the tracked files (git ls-files) for the two names and fails if any match is found.
  - The api starts with no `TRACKER_TOKEN` set.

### REQ-TT-007-48: Default deny for the API
- **Statement:** IF a request reaches an `/api` route that is not on the public list (`GET /health`, the sign-in and enrolment steps, and `GET /api/auth/me`, which answers 401 when signed out), THEN the api shall answer 401 before the route runs.
- **Type:** security
- **Source:** RISK-TT-007-08 (a route added without a check)
- **Acceptance criteria:**
  - A test enumerates every registered `/api` route and fails if one outside the public list has no authentication dependency.
  - Each public route is listed in the test with its reason.

## Audit trail (slice 6)

### REQ-TT-007-49: Every change records the acting user and the channel
- **Statement:** WHEN a service records a change in the activity log, the api shall store the acting user's id in `actor_user_id` and shall keep the existing `actor` column with the value `claude` when the change came through the MCP endpoint and `user` otherwise.
- **Type:** data integrity
- **Source:** scope: every change records the real user and whether it came through Claude; ALCOA attributable
- **Acceptance criteria:**
  - A change made with a personal token of user `alice.example` through MCP records `actor_user_id` of that user and `actor = claude`.
  - A change made in the UI records the same user and `actor = user`.

### REQ-TT-007-50: Security events are recorded without secrets
- **Statement:** The api shall record in the activity log each sign-in success and failure, lockout, enrolment, recovery code use, MFA reset, password change, token creation and revocation, role and membership change, and account creation and disabling; each record shall hold the acting user and target, and no password, code, recovery code, token, secret or session value.
- **Type:** data integrity
- **Source:** scope: sign-ins, failed sign-ins, MFA enrolment and resets, token creation and revocation, role changes; RISK-TT-007-07, RISK-TT-007-10
- **Acceptance criteria:**
  - After one run of each action, the activity log has one row per action with the expected action name.
  - A test searches every activity payload for the test password, code and token and finds none.

### REQ-TT-007-51: Activity rows cannot be edited or deleted
- **Statement:** The api shall provide no update or delete path for activity rows, and the database shall reject any `UPDATE` or `DELETE` on the `activity_log` table made by the application role.
- **Type:** data integrity
- **Source:** scope: nobody can edit or delete the log; RISK-TT-007-10
- **Acceptance criteria:**
  - An `UPDATE activity_log` and a `DELETE FROM activity_log` in a test transaction raise an error from the trigger.
  - Deleting a task or a project leaves its activity rows in place.

### REQ-TT-007-52: Who may read the audit trail
- **Statement:** The api shall return security events (sign-ins, lockouts, role and token changes, account changes) only to application admins and application auditors; project activity shall be returned to project members of any role (including project auditors) for their projects, as today.
- **Type:** security
- **Source:** scope: auditors can read the activity in the UI
- **Acceptance criteria:**
  - A `user` calling `GET /api/security-events` gets 403; an application auditor gets 200.
  - A project auditor reads a project's activity (200); a non-member gets 404.

### REQ-TT-007-53: Existing history is kept as it was
- **Statement:** The migration shall leave every existing `activity_log` row unchanged, with `actor_user_id` empty, and the UI shall label such rows as made before accounts existed.
- **Type:** data integrity
- **Source:** ALCOA: original records are kept; RISK-TT-007-14
- **Acceptance criteria:**
  - A checksum of the old rows before and after migration 0010 is equal.
  - A task's history shows the old rows with the label "before accounts".

## Network and dependencies (cross-cutting)

### REQ-TT-007-54: Plain-HTTP sign-in is allowed; the cookie is Secure only over HTTPS (decided)
- **Statement:** The api shall not refuse a sign-in because it arrives over plain HTTP, and shall mark the session and pending cookies `Secure` only WHEN the request is HTTPS (scheme `https` or `X-Forwarded-Proto: https`).
- **Type:** security
- **Source:** open question O1 (decided: LAN over plain HTTP stays the trusted-home-network case of TT-008); RISK-TT-007-03
- **Acceptance criteria:**
  - A sign-in over plain HTTP from any address proceeds, and its cookies have `HttpOnly` and `SameSite=Lax` but no `Secure`.
  - A sign-in with `X-Forwarded-Proto: https` sets cookies with `Secure`.

### REQ-TT-007-55: Pin the new libraries exactly
- **Statement:** The api shall depend on `argon2-cffi`, `pyotp`, `segno` and `cryptography` only at exact versions recorded in the lock file, and each shall appear in the SOUP section of `design.md` with its version and reason.
- **Type:** security
- **Source:** IEC 62304 SOUP rule; RISK-TT-007-15
- **Acceptance criteria:**
  - A test reads the lock file and fails if one of the four has a range instead of an exact version.
  - The design SOUP table lists the same four names and versions.
