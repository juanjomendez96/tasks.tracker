---
title: "Design: TT-007"
summary: "Sign-in is two steps, password and then a TOTP code (or a recovery code), with a short-lived pending state in between. Passwords use Argon2id; TOTP secrets are encrypted with a key from the environment; session and token values."
type: "spec"
status: "draft"
tags: ["spec", "tt-007"]
aliases: ["TT-007"]
related: []
updated: 2026-11-03
---

# Design: TT-007

_Class A: this design is kept at the depth of a feature with new security architecture. G2 and G3 may be one approval (see `log.md`). Status: drafted, not approved. Nothing here is built until the maintainer approves it._

## Approach
Accounts live in the database. Two kinds of credential resolve to one **principal** (user id, application role, and channel: `ui`, `api` or `claude`) at the edge of the app: a session cookie for the browser, and a personal token in the `Authorization` header for the REST API and MCP. Every service function receives the principal and asks one permission module whether it may read or write a project, board or task. Routers and MCP tools only parse input, pass the principal in and shape the output, as they do today. The shared `TRACKER_TOKEN` check is replaced by this resolution and removed.

Sign-in is two steps, password and then a TOTP code (or a recovery code), with a short-lived pending state in between. Passwords use Argon2id; TOTP secrets are encrypted with a key from the environment; session and token values are random and stored only as SHA-256 hashes. Permissions come from rows read on each request, so a change to a role or membership applies on the next request; there is no permission cache to go stale.

The simplest option that meets the requirements is used throughout: one permission module, one principal type, plain tables, server-side sessions instead of signed tokens, and no new framework.

## Decisions
| Decision | Rationale | Rejected alternatives (one line each) | ADR |
|---|---|---|---|
| Server-side sessions in an httpOnly cookie for the UI | Revocable at once (disable, MFA reset, sign-out); the browser never holds a readable secret | JWT in local storage: cannot be revoked before expiry and is readable by script; signed cookie without a table: cannot be revoked | ADR: authentication architecture |
| Personal bearer tokens for REST and MCP | Claude and scripts need a credential that is not a browser session; revocable per user | Keep one shared token: no per-person identity; OAuth device flow: too much machinery for one local app | ADR: authentication architecture |
| Tokens never in URLs; SSE uses the session cookie | `EventSource` can send cookies, so the query-parameter token is no longer needed; URLs end up in logs | Keep `?token=`: leaks credentials into access logs | ADR: authentication architecture |
| Permission check in services with an explicit principal | Logic lives in services (AGENTS.md); REST, SSE and MCP then cannot disagree | Check in routers: duplicated, easy to miss; check in the UI: not a control | ADR: authorization model |
| Two role levels in tables: `app_role` on users, memberships per project and board | Matches the ticket; simple to query; auditor access is derived, not stored | A single flat role per user: cannot express per-project roles; a role table per permission: more code than needed | ADR: authorization model |
| Automatic project auditor for application auditors, derived at request time (no rows) | Removal of the application role ends access at once; new projects are covered without a backfill | Insert a membership row per project: stale rows when projects are created or roles removed | ADR: authorization model |
| Board roles are a per-board override, limited to editor, reviewer, auditor | Ticket decision; keeps board administration with project admins | A board admin role: a second administrative level the ticket excludes | none (in ADR authorization model) |
| Argon2id via argon2-cffi | Current recommended password hash; library with a reference implementation | bcrypt: lower memory cost, and a 72-byte input limit; PBKDF2: weaker against GPU attacks | ADR: argon2-cffi |
| TOTP via pyotp | Small, widely used RFC 6238 implementation; testable with RFC vectors | Write TOTP ourselves: crypto code we would have to maintain and verify | ADR: pyotp |
| Server-side QR code via segno, returned as inline SVG | No third-party QR service (no data leaves the machine); pure Python, no image library | An online QR service: sends the TOTP secret to a third party; a Pillow-based generator: heavier dependency | ADR: segno |
| Encrypt TOTP secrets with cryptography (AES-GCM) using `TRACKER_SECRET_KEY` | Standard authenticated encryption; key separate from the database | Store secrets in plain text: fails REQ-TT-007-18; a key derived from the admin password: changes whenever the password changes | ADR: cryptography |
| Hash recovery codes and tokens with SHA-256 (not Argon2) | They are 80 or more bits of random data, so a fast hash is not guessable; Argon2 would make each request slow | Argon2 for tokens: slow on every API call with no security gain | ADR: authentication architecture |
| Lockout counter stored on the user row, updated under `SELECT ... FOR UPDATE` | Counter survives restarts and cannot be raced past | In-memory counter: lost on restart, not shared between workers | none |
| Activity log extended with `actor_user_id`; `actor` kept | Existing rows and queries keep working; the channel is still known | Rename `actor` to an enum: rewrites history and breaks the sentences in `tasks.list_activity` | ADR: audit trail |
| Append-only via a database trigger on `activity_log` | Enforced below the application, so a bug in a service cannot edit history | Application rule only: not enforced; hash-chaining every row: more than the ticket asks for | ADR: audit trail |
| Security events written to `activity_log` with other entity types | One audit trail, one reader, one attribution rule | A second table: two places to read and two rules to keep consistent | ADR: audit trail |
| Accounts disabled, never deleted | Keeps attribution in history; the ticket has no deletion | Hard delete: breaks `actor_user_id` history; erasure is a follow-up | none |
| Events are filtered per subscriber at delivery | Ends access at once, with no cache to refresh | Filter at subscribe time: a removed member keeps receiving events until reconnect | none |

## Software items and interfaces
| Item | Change | Interface / contract | Requirements |
|---|---|---|---|
| Backend API: `app/auth.py` | Replaced: resolves the session cookie or bearer token into a principal; default deny; CSRF check for cookie writes | FastAPI dependency `current_principal(request) -> Principal`; `require_authenticated` used by every router | REQ-TT-007-41, -44, -45, -46, -48 |
| Backend API: `app/services/auth.py` (new) | Sign-in steps, lockout, enrolment, recovery codes, MFA reset, sign-out | `password_step(username, password) -> PendingLogin \| Session`; `totp_step(pending, code) -> Session`; `start_enrolment`, `confirm_enrolment`, `use_recovery_code`, `sign_out` | REQ-TT-007-06 to -11, -15, -16 to -24 |
| Backend API: `app/services/users.py` (new) | Bootstrap, create, change role, disable, password reset, MFA reset | `bootstrap_admin(settings)`; `create_user(principal, ...)`; `set_role(principal, user_id, role)`; `disable(principal, user_id)` | REQ-TT-007-01 to -03, -12, -14, -26, -27, -29 |
| Backend API: `app/services/permissions.py` (new) | The only place that decides access | `project_role(principal, project_id) -> Role \| None`; `board_role(principal, board_id) -> Role \| None`; `require(principal, project_id, *, board_id=None, action) -> None` raising `NotFound` when the project is invisible and `Forbidden` when the role is too low | REQ-TT-007-31 to -39 |
| Backend API: `app/services/memberships.py` (new) | Project and board memberships, last-admin guard | `set_project_member`, `remove_project_member`, `set_board_member`, `remove_board_member` | REQ-TT-007-31, -37, -38 |
| Backend API: `app/services/tokens.py` (new) | Personal tokens | `create_token(principal, name, expires_at)` (session only); `list_tokens`; `revoke_token`; `resolve_token(value) -> Principal \| None` | REQ-TT-007-43, -44 |
| Backend API: `app/services/events.py` and `app/api/events.py` | Events carry `project_id`; the stream checks visibility per event | `publish(event, data, project_id)`; the stream calls `permissions.can_see(principal, project_id)` before sending | REQ-TT-007-40 |
| Backend API: `app/services/*` (existing: tasks, boards, links, comments, ideas, fields, views, tags, sessions, projects) | Each function takes `principal`, calls `permissions.require`, and records the actor through `events.record` | Signature gains `principal: Principal` as the first argument after the session | REQ-TT-007-33, -41, -49 |
| Backend API: `app/services/events.py` `record` | Writes `actor_user_id` and `actor` from the principal | `record(session, ..., principal)` | REQ-TT-007-49 |
| Backend API: `app/services/audit.py` (new, small) | Security events | `security_event(session, principal_or_none, action, target)`; never takes secret values (typed arguments only) | REQ-TT-007-50 |
| Backend API: `app/mcp_server.py` | `BearerAuth` resolves a personal token; the principal is stored in a context variable that `tool` passes to services; the shared-token check is removed | `current_principal` context variable; `tool` decorator unchanged otherwise | REQ-TT-007-44, -47 |
| Backend API: `app/config.py` | Adds `TRACKER_ADMIN_USERNAME`, `TRACKER_ADMIN_PASSWORD`, `TRACKER_ADMIN_TOTP_SECRET`, `TRACKER_SECRET_KEY`; removes `TRACKER_TOKEN` | pydantic settings; start-up check for the secret key | REQ-TT-007-01, -18, -47 |
| Database: migration `0010_accounts_and_roles` | Creates the new tables; adds `activity_log.actor_user_id`; creates the append-only trigger | see "Data model" and "Migration plan" | REQ-TT-007-51, -53 |
| Frontend: `src/lib/api.ts` | Sends cookies (`credentials: "same-origin"`) and `X-CSRF-Token` on writes; on 401 navigates to the sign-in page; no `VITE_TRACKER_TOKEN` | `api.get/post/patch/delete` unchanged in shape | REQ-TT-007-46, -47 |
| Frontend: `src/lib/sse.ts` | No token in the URL; relies on the session cookie | `new EventSource("/api/events")` | REQ-TT-007-45 |
| Frontend: `src/features/auth/` (new) | Sign-in, enrolment (QR SVG shown from the server response), recovery codes (shown once), security settings (password, tokens, MFA status) | routes `/sign-in`, `/enrol`, `/settings/security` | REQ-TT-007-06, -17, -21, -30 |
| Frontend: `src/features/admin/` (new) | User admin screen for application admins; members list in project and board settings | route `/admin/users`; members in settings | REQ-TT-007-30, -31 |
| Delivery: compose files, `.env.example`, `Makefile`, `.mcp.json`, CI, `e2e/` | New variables; `VITE_TRACKER_TOKEN` removed; `make admin-qr`; `.mcp.json` takes the personal token from the environment; CI and e2e sign in (see "Test access") | see "Test access" | REQ-TT-007-25, -47 |

## Architecture view
Inline Graphviz. Solid edges are the normal path; the dashed edge is the rule that keeps tokens out of URLs.

```dot
digraph auth_architecture {
  rankdir=LR;
  node [shape=box, style="rounded", fontname="Helvetica", fontsize=11];
  edge [fontname="Helvetica", fontsize=10];

  browser [label="Browser (UI)\nsession cookie, X-CSRF-Token"];
  claude  [label="Claude / scripts\nBearer personal token"];
  rest    [label="REST routers\napp/api (thin)"];
  mcp     [label="MCP tools\napp/mcp_server.py (thin)"];
  princ   [label="current_principal\nuser + app_role + channel"];
  svc     [label="Services\napp/services/* (take principal)"];
  perm    [label="permissions.py\nthe only access decision", style="rounded,filled", fillcolor="#fde7e3"];
  db      [label="PostgreSQL\nusers, sessions, memberships,\nactivity_log (append-only)", shape=cylinder];
  sse     [label="GET /api/events\nfiltered per subscriber"];

  browser -> rest  [label="cookie"];
  claude  -> mcp   [label="Authorization header"];
  rest    -> princ;
  mcp     -> princ;
  princ   -> svc   [label="principal"];
  svc     -> perm  [label="require()"];
  svc     -> db;
  browser -> sse   [label="cookie"];
  sse     -> perm  [label="can_see()"];
  browser -> rest  [label="?token= (removed)", style=dashed, color=gray40, fontcolor=gray40];
}
```

## Data model
Migration `0010_accounts_and_roles`. All timestamps are `timestamptz` in UTC. Enum-like columns are text with a check constraint (no native enum types, so later changes are simple migrations).

| Table | Columns (type) | Constraints and notes |
|---|---|---|
| `users` | `id` pk; `username` text; `display_name` text (default empty); `password_hash` text (Argon2id); `app_role` text (`admin`, `user`, `auditor`); `must_change_password` bool; `disabled_at` timestamptz null; `failed_sign_ins` int default 0; `locked_until` timestamptz null; `created_at`, `updated_at` | unique index on `lower(username)`; username check: 3 to 40 characters, lower-case letters, digits, `.`, `_`, `-`; no email column |
| `totp_credentials` | `user_id` pk and fk users (users are never deleted, so no cascade rule is needed); `secret_encrypted` bytea (AES-GCM nonce and tag included); `confirmed_at` timestamptz null; `last_used_step` bigint null | a user has at most one row; unconfirmed rows are replaced on re-enrolment |
| `recovery_codes` | `id` pk; `user_id` fk; `code_hash` text (SHA-256 hex); `used_at` timestamptz null | unique on `code_hash`; ten rows per confirmed enrolment |
| `sessions` | `id` pk; `user_id` fk; `token_hash` text unique (SHA-256); `csrf_hash` text (SHA-256 of the CSRF secret); `created_at`; `expires_at` (created + 12 h) | a session row is the only proof of sign-in; deleted on sign-out, disable, MFA reset and expiry sweep |
| `pending_logins` | `id` pk; `user_id` fk; `token_hash` text unique; `created_at`; `expires_at` (created + 5 min); `used_at` null | single use; swept after expiry |
| `api_tokens` | `id` pk; `user_id` fk; `name` text; `token_prefix` text (first 8 characters, shown in lists); `token_hash` text unique; `created_at`; `expires_at` null; `last_used_at` null; `revoked_at` null | value shown once; prefix for identification only |
| `project_memberships` | `id` pk; `project_id` fk projects cascade; `user_id` fk users; `role` text (`admin`, `editor`, `reviewer`, `auditor`) | unique (`project_id`, `user_id`); auditor rows are never created for application auditors |
| `board_memberships` | `id` pk; `board_id` fk boards cascade; `user_id` fk users; `role` text (`editor`, `reviewer`, `auditor`) | unique (`board_id`, `user_id`); check `role <> 'admin'` |
| `activity_log` (changed) | existing columns kept; add `actor_user_id` bigint null fk users | `actor` stays `user` or `claude`; legacy rows keep `actor_user_id` null; trigger rejects `UPDATE` and `DELETE` |

Activity entity types added: `user`, `session`, `api_token`, `membership`, `board_membership`. Security actions: `auth.signed_in`, `auth.failed`, `auth.locked`, `auth.signed_out`, `auth.enrolled`, `auth.recovery_used`, `auth.mfa_reset`, `auth.password_changed`, `token.created`, `token.revoked`, `user.created`, `user.role_changed`, `user.disabled`, `user.password_reset`, `membership.changed`, `membership.removed`. Payloads hold ids, role names and reasons, never values of secrets.

```dot
digraph data_model {
  rankdir=LR;
  node [shape=box, style="rounded", fontname="Helvetica", fontsize=10];
  edge [fontname="Helvetica", fontsize=9];
  users       [label="users\napp_role, disabled_at,\nfailed_sign_ins, locked_until"];
  totp        [label="totp_credentials\nsecret_encrypted, confirmed_at"];
  recovery    [label="recovery_codes\ncode_hash, used_at"];
  sessions    [label="sessions\ntoken_hash, expires_at"];
  pending     [label="pending_logins\ntoken_hash, expires_at"];
  tokens      [label="api_tokens\ntoken_hash, expires_at, revoked_at"];
  pmem        [label="project_memberships\nrole: admin|editor|reviewer|auditor"];
  bmem        [label="board_memberships\nrole: editor|reviewer|auditor"];
  projects    [label="projects (existing)"];
  boards      [label="boards (existing)"];
  activity    [label="activity_log (existing)\n+ actor_user_id, append-only"];
  users -> totp [label="0..1"];
  users -> recovery [label="0..n"];
  users -> sessions [label="0..n"];
  users -> pending [label="0..n"];
  users -> tokens [label="0..n"];
  users -> pmem [label="0..n"];
  users -> bmem [label="0..n"];
  projects -> pmem [label="cascade"];
  boards -> bmem [label="cascade"];
  users -> activity [label="actor_user_id", style=dashed];
}
```

## Services and endpoints

### Principal and permissions
- `Principal(user_id, app_role, channel)` is created only by `current_principal` (REST) or by the MCP wrapper. `channel` is `ui`, `api` or `claude`; `actor` in the activity log is `claude` for `claude` and `user` otherwise.
- `permissions.project_role` returns, in order: the board role if a board is given and a board membership exists; otherwise the project membership role; otherwise `auditor` if the application role is `auditor`; otherwise `None`.
- Role rank for actions: `admin` (administer project and boards, manage members) > `editor` (content writes) > `reviewer` (comments) > `auditor` (reads). Actions: `read`, `comment`, `write_content`, `administer`, `manage_members`.
- `require` returns `NotFound` (404) when the project is invisible (`None` role) and `Forbidden` (403) when the role lacks the action. Board overrides apply to the board only; project-wide actions (members, project settings) use the project role.
- Application admins get no implicit project role. Creating a project is an application-admin action checked in `services/projects.py`.

### Endpoints (new or changed)
| Method and path | Who | Purpose | Requirements |
|---|---|---|---|
| `POST /api/auth/sign-in` | public | Step 1: username and password. Returns `totp_required` or `enrol_required` with a `tt_pending` cookie (`Path=/api/auth`, `HttpOnly`, `SameSite=Lax`, `Secure` over HTTPS) | -06, -07, -11, -54 |
| `POST /api/auth/enrol/start` | pending cookie | Creates or replaces the unconfirmed TOTP secret; returns `otpauth_uri` and `qr_svg` | -17 |
| `POST /api/auth/enrol/confirm` | pending cookie | Body `{code}`; confirms the credential; creates a session; returns the ten recovery codes once | -18, -19, -21 |
| `POST /api/auth/totp` | pending cookie | Body `{code}` or `{recovery_code}`; creates a session | -19, -20, -22 |
| `POST /api/auth/sign-out` | session | Deletes the session | -10 |
| `GET /api/auth/me` | public (401 when signed out) | Returns the user, app role, `must_change_password` and the CSRF value for the session | -48 |
| `POST /api/auth/password` | session | Changes the own password (current password required) | -04, -05, -14 |
| `GET /api/tokens`, `POST /api/tokens`, `DELETE /api/tokens/{id}` | session | List (prefix, name, dates), create (value once), revoke | -43 |
| `GET /api/users`, `POST /api/users` | application admin | List; create with username, app role and temporary password | -14, -26, -27 |
| `PATCH /api/users/{id}` | application admin | Change app role or disable (`disabled: true`) | -12, -26, -27, -29 |
| `POST /api/users/{id}/password-reset` | application admin | Sets a temporary password and `must_change_password`; ends sessions | -14, -27 |
| `POST /api/users/{id}/mfa-reset` | application admin | Deletes TOTP, recovery codes and sessions | -23, -27 |
| `POST /api/projects` | application admin | Creates a project and names its first project admin (`first_admin_username`) | -28 |
| `GET/POST /api/projects/{id}/members`, `PATCH/DELETE /api/projects/{id}/members/{user_id}` | project admin | Project memberships | -31, -38 |
| `PUT/DELETE /api/boards/{id}/members/{user_id}` | project admin | Board override (`editor`, `reviewer`, `auditor`) | -37 |
| `GET /api/projects/{id}/activity` | any role on the project (reads), per existing rules | Project activity, with actor names and `before accounts` label | -52, -53 |
| `GET /api/security-events` | application admin or application auditor | Security events, newest first, paged | -52 |
| `GET /api/events` | session cookie | SSE stream, filtered per subscriber | -40, -45 |

Errors follow the existing mapping: `NotFound` to 404, `Invalid` to 422, and the new `Forbidden` to 403; `Unauthenticated` to 401 (in `services/errors.py`, mapped in `app/main.py`). The MCP layer turns each into `ToolError` with the same message, as today.

### MCP
- Tools keep their names and arguments. Each tool runs with the principal of its token. A token of an `editor` can create a task; the same tool with a `reviewer` token is refused with the same message as REST.
- `add_comment` is allowed for reviewers and above; other write tools need editor or above. Project-structure tools (boards, columns, fields) need project admin.
- Documentation of `docs/mcp-tools.md` is updated for the new connection (personal token), not for new tools. No new MCP tool is added by this change.

## Sign-in state machine
```dot
digraph sign_in {
  rankdir=LR;
  node [shape=box, style="rounded", fontname="Helvetica", fontsize=11];
  edge [fontname="Helvetica", fontsize=10];
  start      [label="signed out", style="rounded"];
  pw         [label="password step"];
  enrol      [label="enrolment\n(QR, confirm code)"];
  totp       [label="code step\n(TOTP or recovery)"];
  session    [label="signed in\n12 h session", style="rounded,filled", fillcolor="#e3f4e3"];
  locked     [label="locked\n15 min", style="rounded,filled", fillcolor="#fde7e3"];
  start -> pw       [label="username + password"];
  pw -> enrol       [label="no confirmed TOTP"];
  pw -> totp        [label="confirmed TOTP"];
  pw -> pw          [label="wrong: count +1", style=dashed];
  enrol -> session  [label="valid code"];
  enrol -> enrol    [label="wrong: count +1", style=dashed];
  totp -> session   [label="valid, unused code"];
  totp -> totp      [label="wrong or reused: count +1", style=dashed];
  pw -> locked      [label="5th failure"];
  totp -> locked    [label="5th failure"];
  locked -> pw      [label="after 15 min"];
  session -> start  [label="sign-out, expiry, disable, MFA reset"];
}
```

## Permission flow
```dot
digraph permission_flow {
  rankdir=TB;
  node [shape=box, style="rounded", fontname="Helvetica", fontsize=11];
  edge [fontname="Helvetica", fontsize=10];
  req    [label="request with principal"];
  board  [label="board given and\nboard membership?", shape=diamond];
  pm     [label="project membership?", shape=diamond];
  aud    [label="application auditor?", shape=diamond];
  none   [label="no role: 404 (not found)", style="rounded,filled", fillcolor="#fde7e3"];
  action [label="role allows the action?", shape=diamond];
  ok     [label="run the service", style="rounded,filled", fillcolor="#e3f4e3"];
  deny   [label="403 forbidden", style="rounded,filled", fillcolor="#fde7e3"];
  req -> board;
  board -> action [label="yes: board role"];
  board -> pm [label="no"];
  pm -> action [label="yes"];
  pm -> aud [label="no"];
  aud -> action [label="yes: auditor"];
  aud -> none [label="no"];
  action -> ok [label="yes"];
  action -> deny [label="no"];
}
```

## Migration plan
1. Take a dump: `pg_dump` of the dev database to a file outside the repository, before anything else.
2. Rehearse on a restored copy: restore the dump into a scratch database, run `alembic upgrade head`, run the test suite against it, run `alembic check`.
3. Deploy: the api container runs `alembic upgrade head` (migration `0010_accounts_and_roles`). It creates the new tables and the `actor_user_id` column and the trigger. It changes no existing row (REQ-TT-007-53).
4. Start-up order in the api, after migrations: (a) create the `Inbox` project if none exists (existing behaviour); (b) if no application admin exists and the `TRACKER_ADMIN_*` variables are set, create the admin, store the optional TOTP secret confirmed, and make that admin project admin of every existing project (REQ-TT-007-42). A second start changes nothing.
5. Until the admin has signed in, nobody can use the UI or the API. This is the only window with no accounts, and it is on the maintainer's machine.
6. Claude's MCP configuration is switched to a personal token before the shared token is removed (see the slice order in `tasks.md`).
7. Rollback: stop the api; restore the `pg_dump` (the only complete rollback, since the trigger and the new columns are not reversible without losing data written after the migration); or run the migration's `downgrade` on a database with no changes made after the migration. The downgrade drops the new tables and the trigger, and removes `actor_user_id` (its values are lost, so only use it before any new change).

## Test access (how e2e and CI sign in once `TRACKER_TOKEN` is gone)
- **Backend tests** (`make test`, real Postgres): fixtures create users, memberships and sessions with the services; a helper signs in through the real sign-in endpoints using `pyotp` to compute the current code. Tests for permissions use one user per role, so each rule is tested as a real principal. No shared token exists.
- **End-to-end tests** (`make e2e`, Playwright, against the running stack):
  1. `global-setup.ts` reads `E2E_ADMIN_USERNAME`, `E2E_ADMIN_PASSWORD` and `E2E_ADMIN_TOTP_SECRET` from the environment (the maintainer's `.env` values for local runs, or the CI values below). It signs in as the application admin through the real endpoints, using a TOTP code computed in Node with `node:crypto` (RFC 6238, tested with the RFC vector). No new npm package.
  2. The same setup creates a per-run application user with a random name and a temporary password, signs in as that user, completes enrolment (reading the secret from the server's `otpauth` URI), confirms a code, and creates a personal token. Teardown disables the user; test projects are deleted as now.
  3. `seedProject()` uses that token as a bearer header (`apiContext()`), so the helper exercises the same path as Claude.
  4. Role tests create one user per role with the admin's API and sign each in with a session.
- **CI** (`ci.yml`): the workflow generates `TRACKER_ADMIN_PASSWORD`, `TRACKER_ADMIN_TOTP_SECRET` and `TRACKER_SECRET_KEY` for each run (`openssl rand`) and writes them to `.env` before `docker compose up`. They are never stored as repository secrets and never printed. The e2e job passes the admin values to Playwright. Since the stack is created and destroyed in the job, nothing persists.
- **Local runs:** the maintainer keeps the three bootstrap values in `.env` (git-ignored) and `make e2e` reads the admin values from there. `.env.example` documents the variables with empty values; it contains no working credential.
- The e2e test accounts are disabled, not deleted, at teardown. They stay in the local dev database as disabled accounts (open question O6 in `scope.md`).

## Configuration changes
| Variable | Where | Meaning |
|---|---|---|
| `TRACKER_ADMIN_USERNAME` | `.env`, api | Bootstrap admin username (used once) |
| `TRACKER_ADMIN_PASSWORD` | `.env`, api | Bootstrap admin password (used once; stored as Argon2id) |
| `TRACKER_ADMIN_TOTP_SECRET` | `.env`, api | Optional bootstrap TOTP secret (used once; stored encrypted) |
| `TRACKER_SECRET_KEY` | `.env`, api | Key for encrypting TOTP secrets (open question O3); the api refuses to start without it |
| `TRACKER_TOKEN` | removed | Replaced by personal tokens |
| `VITE_TRACKER_TOKEN` | removed | Frontend no longer embeds a secret |
| `E2E_ADMIN_USERNAME`, `E2E_ADMIN_PASSWORD`, `E2E_ADMIN_TOTP_SECRET` | `.env` (local), CI env | Used only by the e2e global setup |

`.mcp.json` takes the personal token from the environment variable `TRACKER_API_TOKEN`; it contains no token. The variable is set in the user's own shell or local settings, which the repository does not track; the exact location is written in the README in the same change.

## Security design notes
- Cookie: `tt_session`, `HttpOnly`, `SameSite=Lax`, `Secure` over HTTPS (O1), `Path=/`, `Max-Age` equal to the remaining session time. Pending cookie: `tt_pending`, `Path=/api/auth`.
- Session and token values: 32 random bytes (`secrets.token_urlsafe`), stored as SHA-256. Comparison by hash lookup; no secret-dependent branch beyond the lookup.
- CSRF: each session has a CSRF secret; `GET /api/auth/me` returns it to the page; the page sends it as `X-CSRF-Token`. Compared with `hmac.compare_digest`.
- Lockout: the counter update and the check happen under `SELECT ... FOR UPDATE` on the user row, so parallel guesses cannot exceed five.
- Enumeration: an unknown username runs one Argon2 verification against a fixed dummy hash, and returns the same body and status as a wrong password.
- TOTP: `pyotp.TOTP(secret).verify(code, valid_window=1)`, with the accepted step recorded in `last_used_step`; a step not later than the stored one is refused.
- Encryption: AES-GCM with a random 96-bit nonce per write; the key is 32 bytes from `TRACKER_SECRET_KEY` (base64). The start-up check refuses the placeholder value.
- QR: `segno` makes an SVG of the `otpauth://totp/` URI with the issuer `Tasks Tracker` and the username as label. The response is `image/svg+xml` in JSON, inline in the page.
- Logging: the structured log never includes request bodies for `/api/auth/*`. Security events carry ids and actions only.
- Headers: responses from `/api/auth/*` carry `Cache-Control: no-store`.
- Password change and admin reset end all other sessions of the user.

## SOUP changes
New third-party components. Versions are pinned exactly in `backend/pyproject.toml` (the project has no lock file); each was published at least two weeks before the build (checked on the package index on 2026-11-02).

| Component | Version | Licence | Why | Requirements that depend on it | Known issues to check at G3 |
|---|---|---|---|---|---|
| argon2-cffi | 25.1.0 | MIT | Argon2id password and hash handling | -04, -05, -07 | reviewed advisories for the chosen version |
| pyotp | 2.10.0 | MIT | RFC 6238 TOTP | -06, -19, -20, -24 | reviewed advisories |
| segno | 1.6.6 | BSD-3-Clause | Server-side QR code as SVG | -17, -25 | reviewed advisories |
| cryptography | 50.0.2 | Apache-2.0 or BSD-3-Clause (dual) | AES-GCM for TOTP secrets | -18 | reviewed advisories; OpenSSL bundled in wheels |

Test-only: `pyotp` in the backend test dependencies. Node: no new package (`node:crypto`).

## ADRs
Written as `Proposed` (numbers from `docs/adr/`). Each is set to `Accepted` when G3 is approved, as the SDD rules require.
1. Authentication architecture: session cookies for the UI, personal bearer tokens for REST and MCP, no shared token. Written as [ADR-0003](../../adr/0003-authenticate-with-sessions-and-personal-tokens.md).
2. Authorization model: application roles and project and board memberships, enforced in services with a principal. Written as [ADR-0004](../../adr/0004-authorize-with-two-role-levels.md).
3. Audit trail: acting user on every change, security events in the activity log, append-only by trigger. Not yet written; it is not in this documentation pass.
4. New library: argon2-cffi for password hashing. Written as [ADR-0005](../../adr/0005-adopt-argon2-pyotp-segno-and-cryptography.md), with items 5 to 7.
5. New library: pyotp for TOTP codes. Written as [ADR-0005](../../adr/0005-adopt-argon2-pyotp-segno-and-cryptography.md).
6. New library: segno for server-side QR codes. Written as [ADR-0005](../../adr/0005-adopt-argon2-pyotp-segno-and-cryptography.md).
7. New library: cryptography for encrypting TOTP secrets at rest (with `TRACKER_SECRET_KEY`). Written as [ADR-0005](../../adr/0005-adopt-argon2-pyotp-segno-and-cryptography.md).

## Task order and slices
See `tasks.md`. The order keeps the app working at each step: accounts and sessions first (no route change yet), then MFA, roles, memberships and checks, then tokens and removal of the shared token, then the audit trail.

## Rejected alternatives in short
- Email for invites and reset: out of scope by decision.
- A managed identity provider: adds a service and a dependency the ticket does not ask for.
- A permission cache: stale after a role change; the check is cheap enough to run per request.
- A separate audit database: a second store to keep consistent; one table with a trigger is enough.
