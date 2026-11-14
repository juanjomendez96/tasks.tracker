---
title: "Tasks: TT-007"
summary: "The ordered build tasks of TT-007, each with its requirements and tests."
type: "spec"
status: "draft"
tags: ["spec", "tt-007"]
aliases: ["TT-007"]
related: []
updated: 2026-11-03
---

# Tasks: TT-007

_Ordered. Each task is small enough for one red-green-refactor cycle and one commit. Only what is listed here gets built. Status: tasks 1 to 18 are `done` (built overnight in six slices on `feat/tt-007-auth-rbac`); task 19 (documentation) is left to a separate documentation change. G1–G3 are still pending the maintainer._

Ordering rule: each task leaves the app working. Until task 16 the old shared token still works, so the e2e suite and Claude keep working during the build. Test ids are `TEST-TT-007-NN` and each one verifies `REQ-TT-007-NN` of the same number, so the mapping below is one to one.

Test layers: backend tests run against real Postgres (`make test`); UI behaviour gets a Playwright test with `evidence(page, "...")` screenshots for the PR (`make e2e`).

## Slices (one PR each, `feat:` type, squash-merged)

| Slice | Name | Tasks | Ends with |
|---|---|---|---|
| S1 | Users, passwords, sessions and the bootstrap admin | 1 to 3 | Accounts exist and can be created by bootstrap; no route change yet |
| S2 | MFA: TOTP, QR enrolment, recovery codes, sign-in endpoints, CSRF | 4 to 7 | Sign-in works in the UI and the API; the shared token still works |
| S3 | Application roles and user administration | 8 to 9 | Application admins manage accounts from the UI |
| S4 | Project and board memberships, permission checks, live-update filter | 10 to 13 | Every service checks the principal; invisible projects are not found |
| S5 | Personal API tokens, MCP on tokens, removal of `TRACKER_TOKEN` | 14 to 16 | Claude and e2e use personal tokens; the shared token is gone |
| S6 | Audit trail and auditor views | 17 to 18 | Every change attributed; append-only log; auditors can read |

## Tasks

| # | Slice | Task | Requirements | Tests | Status |
|---|---|---|---|---|---|
| 1 | S1 | Migration `0010_accounts_and_roles` (new tables, `activity_log.actor_user_id`, no data change); `users` model and Argon2id hashing; bootstrap admin at start-up (with project-admin grant for existing projects); `.env.example` entries; start-up refusal for weak or missing bootstrap password; `alembic check` clean; four library pins in the lock file | REQ-TT-007-01, -02, -03, -04, -05, -42, -53, -55 | TEST-TT-007-01, -02, -03, -04, -05, -42, -53, -55 | done |
| 2 | S1 | Password step and session service: generic failure for unknown user and wrong password; lockout (five failures, 15 minutes, row lock, reset on success); session creation with hashed 256-bit token, 12-hour expiry, sign-out; cookie attributes as a function | REQ-TT-007-07, -08, -09, -10, -11 | TEST-TT-007-07, -08, -09, -10, -11 | done |
| 3 | S1 | No email: schema and OpenAPI check; the `users` model has no email field | REQ-TT-007-13 | TEST-TT-007-13 | done |
| 4 | S2 | Sign-in endpoints (`/api/auth/sign-in`, `/enrol/start`, `/enrol/confirm`, `/totp`, `/sign-out`, `/me`); pending sign-in (hashed, five minutes, single use); principal and session resolution in `app/auth.py`; enrolment with QR as server-side SVG; no session without a confirmed TOTP; plain-HTTP refusal from non-loopback addresses (proposal O1); CSRF header for cookie writes | REQ-TT-007-06, -15, -16, -17, -46, -54 | TEST-TT-007-06, -15, -16, -17, -46, -54 | done |
| 5 | S2 | TOTP: RFC 6238 verification with one-step window and replay protection; secret encryption with `TRACKER_SECRET_KEY` (start-up refusal for missing or placeholder key); enrolment confirmation | REQ-TT-007-18, -19, -20 | TEST-TT-007-18, -19, -20 | done |
| 6 | S2 | Recovery codes: ten on confirmation, hashed, shown once; single use at sign-in; re-enrolment voids old codes | REQ-TT-007-21, -22 | TEST-TT-007-21, -22 | done |
| 7 | S2 | Bootstrap TOTP secret stored as confirmed; `make admin-qr` (prints only, stores nothing); UI: sign-in, enrolment and recovery-code pages with a Playwright test and screenshots | REQ-TT-007-24, -25 | TEST-TT-007-24, -25 | done |
| 8 | S3 | Application roles (one per user, check constraint); user administration service and endpoints (list, create with temporary password, change role, disable, password reset, MFA reset); admin-only checks; last-admin guard; password change on `must_change_password`; disable revokes sessions and tokens | REQ-TT-007-12, -14, -23, -26, -27, -29 | TEST-TT-007-12, -14, -23, -26, -27, -29 | done |
| 9 | S3 | User admin screen (admin only, route guard) and security settings page (own password change, MFA status); Playwright test for admin and for a plain user redirected away; screenshots | REQ-TT-007-30 | TEST-TT-007-30 | done |
| 10 | S4 | Membership tables and migration content; `permissions.py` (project role, board override, auditor derivation, `require`); principal passed to every service function that touches project data, with the permission check in each; project creation by application admins with the first project admin; project-admin-only membership management; last project admin guard; board role overrides (no `admin`) | REQ-TT-007-28, -31, -32, -33, -34, -35, -36, -37, -38, -41 | TEST-TT-007-28, -31, -32, -33, -34, -35, -36, -37, -38, -41 | done |
| 11 | S4 | Invisible projects answer as not found (REST and MCP, including application admins); default deny for `/api` with a route inventory test listing public routes and their reasons | REQ-TT-007-39, -48 | TEST-TT-007-39, -48 | done |
| 12 | S4 | Live updates: events carry `project_id`; the stream checks visibility per event at delivery | REQ-TT-007-40 | TEST-TT-007-40 | done |
| 13 | S4 | Members UI in project and board settings (Playwright, screenshots); role tests with one user per role through REST and MCP | REQ-TT-007-31, -37 (UI) | TEST-TT-007-31 (UI part) | done |
| 14 | S5 | Personal API tokens: create (session only), list, revoke, expiry; bearer resolution for REST and MCP; 401 for unknown, expired, revoked or disabled; tokens refused in query strings; token page in security settings (Playwright) | REQ-TT-007-43, -44, -45 | TEST-TT-007-43, -44, -45 | done |
| 15 | S5 | Claude: `.mcp.json` takes `TRACKER_API_TOKEN` from the environment; `docs/mcp-tools.md` and the README explain the setup; MCP tests run as token principals | REQ-TT-007-44 (MCP part) | TEST-TT-007-44 (MCP part) | done |
| 16 | S5 | Remove `TRACKER_TOKEN` and `VITE_TRACKER_TOKEN` everywhere (api settings, compose files, frontend build, `.mcp.json`, CI, e2e helpers, `.env.example`, docs, tests); e2e and CI sign in with the admin account and a per-run user (see design "Test access"); repository search test | REQ-TT-007-47 | TEST-TT-007-47 | done |
| 17 | S6 | Acting user on every change (`actor_user_id`; `actor` = `claude` or `user`); security events for sign-in, failure, lockout, enrolment, recovery use, MFA reset, password change, token and account and role and membership changes; no secrets in payloads (payload search test) | REQ-TT-007-49, -50 | TEST-TT-007-49, -50 | done |
| 18 | S6 | Append-only: trigger on `activity_log` for `UPDATE` and `DELETE`; `GET /api/security-events` for application admins and auditors; project activity for members (auditors included) with the "before accounts" label for legacy rows; auditor view in the UI (Playwright, screenshots) | REQ-TT-007-51, -52 | TEST-TT-007-51, -52 | done |
| 19 | docs | Documentation of the behaviour (definition of done): `README.md` (sign-in, bootstrap variables, `make admin-qr`, personal token setup), `docs/architecture.md` (Authentication section), `docs/data-model.md` (new tables), `docs/mcp-tools.md`, `CLAUDE.md` (commands and conventions), `.env.example`, `docs/samd/config.md` (data categories now include accounts and sign-in history, RISK-TT-007-16); regenerate `docs/samd/traceability.md` | REQ-TT-007-13, -47 (documentation of these) | TEST-TT-007-13, -47 (checked by tests) | todo |

Note on task 13 and task 15: the requirement is one behaviour; the UI or MCP part is listed on the row to show which test layer proves it.

## Requirement to test map

| Requirement | Test | Slice | Task |
|---|---|---|---|
| REQ-TT-007-01 | TEST-TT-007-01 | S1 | 1 |
| REQ-TT-007-02 | TEST-TT-007-02 | S1 | 1 |
| REQ-TT-007-03 | TEST-TT-007-03 | S1 | 1 |
| REQ-TT-007-04 | TEST-TT-007-04 | S1 | 1 |
| REQ-TT-007-05 | TEST-TT-007-05 | S1 | 1 |
| REQ-TT-007-06 | TEST-TT-007-06 | S2 | 4 |
| REQ-TT-007-07 | TEST-TT-007-07 | S1 | 2 |
| REQ-TT-007-08 | TEST-TT-007-08 | S1 | 2 |
| REQ-TT-007-09 | TEST-TT-007-09 | S1 | 2 |
| REQ-TT-007-10 | TEST-TT-007-10 | S1 | 2 |
| REQ-TT-007-11 | TEST-TT-007-11 | S1 | 2 |
| REQ-TT-007-12 | TEST-TT-007-12 | S3 | 8 |
| REQ-TT-007-13 | TEST-TT-007-13 | S1 | 3 |
| REQ-TT-007-14 | TEST-TT-007-14 | S3 | 8 |
| REQ-TT-007-15 | TEST-TT-007-15 | S2 | 4 |
| REQ-TT-007-16 | TEST-TT-007-16 | S2 | 4 |
| REQ-TT-007-17 | TEST-TT-007-17 | S2 | 4 |
| REQ-TT-007-18 | TEST-TT-007-18 | S2 | 5 |
| REQ-TT-007-19 | TEST-TT-007-19 | S2 | 5 |
| REQ-TT-007-20 | TEST-TT-007-20 | S2 | 5 |
| REQ-TT-007-21 | TEST-TT-007-21 | S2 | 6 |
| REQ-TT-007-22 | TEST-TT-007-22 | S2 | 6 |
| REQ-TT-007-23 | TEST-TT-007-23 | S3 | 8 |
| REQ-TT-007-24 | TEST-TT-007-24 | S2 | 7 |
| REQ-TT-007-25 | TEST-TT-007-25 | S2 | 7 |
| REQ-TT-007-26 | TEST-TT-007-26 | S3 | 8 |
| REQ-TT-007-27 | TEST-TT-007-27 | S3 | 8 |
| REQ-TT-007-28 | TEST-TT-007-28 | S4 | 10 |
| REQ-TT-007-29 | TEST-TT-007-29 | S3 | 8 |
| REQ-TT-007-30 | TEST-TT-007-30 | S3 | 9 |
| REQ-TT-007-31 | TEST-TT-007-31 | S4 | 10, 13 |
| REQ-TT-007-32 | TEST-TT-007-32 | S4 | 10 |
| REQ-TT-007-33 | TEST-TT-007-33 | S4 | 10 |
| REQ-TT-007-34 | TEST-TT-007-34 | S4 | 10 |
| REQ-TT-007-35 | TEST-TT-007-35 | S4 | 10 |
| REQ-TT-007-36 | TEST-TT-007-36 | S4 | 10 |
| REQ-TT-007-37 | TEST-TT-007-37 | S4 | 10, 13 |
| REQ-TT-007-38 | TEST-TT-007-38 | S4 | 10 |
| REQ-TT-007-39 | TEST-TT-007-39 | S4 | 11 |
| REQ-TT-007-40 | TEST-TT-007-40 | S4 | 12 |
| REQ-TT-007-41 | TEST-TT-007-41 | S4 | 10 |
| REQ-TT-007-42 | TEST-TT-007-42 | S1 | 1 |
| REQ-TT-007-43 | TEST-TT-007-43 | S5 | 14 |
| REQ-TT-007-44 | TEST-TT-007-44 | S5 | 14, 15 |
| REQ-TT-007-45 | TEST-TT-007-45 | S5 | 14 |
| REQ-TT-007-46 | TEST-TT-007-46 | S2 | 4 |
| REQ-TT-007-47 | TEST-TT-007-47 | S5 | 16 |
| REQ-TT-007-48 | TEST-TT-007-48 | S4 | 11 |
| REQ-TT-007-49 | TEST-TT-007-49 | S6 | 17 |
| REQ-TT-007-50 | TEST-TT-007-50 | S6 | 17 |
| REQ-TT-007-51 | TEST-TT-007-51 | S6 | 18 |
| REQ-TT-007-52 | TEST-TT-007-52 | S6 | 18 |
| REQ-TT-007-53 | TEST-TT-007-53 | S1 | 1 |
| REQ-TT-007-54 | TEST-TT-007-54 | S2 | 4 |
| REQ-TT-007-55 | TEST-TT-007-55 | S1 | 1 |

Each TEST id is written as a docstring or name in its test, for example `"""TEST-TT-007-11 verifies REQ-TT-007-11."""`, so `trace_check.py` can link it.

## Test plan (what each test proves, short)
- TEST-TT-007-01: bootstrap creates an enabled admin with an Argon2id hash on a fresh database.
- TEST-TT-007-02: an existing admin is unchanged after start with different variables.
- TEST-TT-007-03: empty or short bootstrap password creates nothing and warns without the value.
- TEST-TT-007-04: stored hashes start with `$argon2id$`; no password in logs or responses.
- TEST-TT-007-05: 11 characters refused, 12 accepted (bootstrap, create, change).
- TEST-TT-007-06: correct password with confirmed TOTP gives `totp_required` and no session.
- TEST-TT-007-07: unknown user and wrong password give identical responses; dummy hash is verified.
- TEST-TT-007-08: session token hashed; cookie has the four attributes.
- TEST-TT-007-09: session refused at 12 h + 1 s (fixed clock), accepted at 11 h 59 min.
- TEST-TT-007-10: sign-out deletes the row; the old cookie gets 401.
- TEST-TT-007-11: sixth attempt refused for 15 minutes; concurrent attempts respect the count.
- TEST-TT-007-12: disable revokes sessions and tokens; sign-in refused.
- TEST-TT-007-13: no email column or property in the schema; no mail client imported.
- TEST-TT-007-14: admin-set password forces a change; only change and sign-out allowed until then.
- TEST-TT-007-15: pending sign-in expires after five minutes and is single use.
- TEST-TT-007-16: no session for an account without a confirmed TOTP.
- TEST-TT-007-17: enrolment returns an `otpauth://` URI and an SVG generated locally; restart of enrolment replaces the secret.
- TEST-TT-007-18: stored secret is not plain base32; start refuses a missing or placeholder key without printing it.
- TEST-TT-007-19: RFC 6238 vector accepted; a code two steps away refused.
- TEST-TT-007-20: same code twice: second refused; earlier step refused.
- TEST-TT-007-21: ten codes; table holds hashes only; re-enrolment voids old codes.
- TEST-TT-007-22: recovery code works once; failed recovery counts toward the lockout.
- TEST-TT-007-23: MFA reset deletes credential, codes and sessions; event recorded.
- TEST-TT-007-24: bootstrap TOTP secret gives `totp_required` on first sign-in.
- TEST-TT-007-25: `make admin-qr` output decodes to the env URI; no file or database write.
- TEST-TT-007-26: default role `user`; unknown role refused with 422.
- TEST-TT-007-27: five user-admin endpoints return 403 for `user` and `auditor`, success for `admin`.
- TEST-TT-007-28: `user` cannot create a project (403); admin must name the first project admin (422 otherwise).
- TEST-TT-007-29: last enabled admin cannot be demoted or disabled.
- TEST-TT-007-30: admin sees the user admin screen (Playwright); a user is redirected away.
- TEST-TT-007-31: editor refused on membership management; duplicate membership row refused by the database.
- TEST-TT-007-32: project admin deletes a column with `move_to`; editor gets 403.
- TEST-TT-007-33: editor completes each listed write, recorded with the editor.
- TEST-TT-007-34: reviewer comments (201); task writes 403 with no row change.
- TEST-TT-007-35: project auditor reads history; writes including comments 403.
- TEST-TT-007-36: application auditor reads a project created later with no row; after role change, 404.
- TEST-TT-007-37: board editor role overrides project reviewer on one board only; board `admin` refused (422).
- TEST-TT-007-38: last project admin cannot be removed or demoted.
- TEST-TT-007-39: application admin without membership gets 404 for project, boards, tasks and search; same body as for a missing id.
- TEST-TT-007-40: subscriber receives only visible projects' events; removed member stops receiving them.
- TEST-TT-007-41: a static check lists service functions that touch project tables and fails if one lacks `principal`; REST and MCP give the same result for the same principal.
- TEST-TT-007-42: first start after migration makes the admin project admin of every existing project; second start adds nothing.
- TEST-TT-007-43: token value shown once; hash stored; a token-authenticated create-token call gets 403.
- TEST-TT-007-44: editor token creates a task; the same token cannot create a project; expired, revoked and disabled tokens get 401 on REST and `/mcp`.
- TEST-TT-007-45: `?token=` ignored (401); cookie-authenticated `/api/events` streams.
- TEST-TT-007-46: cookie write without `X-CSRF-Token` gets 403 and changes nothing; with it succeeds; token requests exempt.
- TEST-TT-007-47: no `TRACKER_TOKEN` or `VITE_TRACKER_TOKEN` in `git ls-files`; api starts without it.
- TEST-TT-007-48: route inventory: every `/api` route outside the public list has an authentication dependency.
- TEST-TT-007-49: UI write and MCP write record `actor_user_id` and the right `actor` value.
- TEST-TT-007-50: each listed security action produces one row; payload search finds no test password, code or token.
- TEST-TT-007-51: `UPDATE` and `DELETE` on `activity_log` raise from the trigger; deleting a task keeps its rows.
- TEST-TT-007-52: user gets 403 on security events; auditor gets 200; project auditor reads project activity; non-member 404.
- TEST-TT-007-53: checksum of legacy rows unchanged after migration; history shows the "before accounts" label.
- TEST-TT-007-54: sign-in over HTTP from a non-loopback address gets 400; from localhost proceeds; message does not reveal the account.
- TEST-TT-007-55: lock file has exact pins for the four libraries; the design SOUP table matches.

## Dependencies between tasks
- Task 2 needs task 1 (tables and hashing). Task 4 needs tasks 2 and 5 (pending sign-in uses the session and TOTP). Task 5 needs task 1 (encryption key from config).
- Task 8 needs task 4 (a principal exists after sign-in). Task 10 needs task 8 (application roles).
- Task 16 needs tasks 13 and 15 (members and Claude on tokens are in place before the shared token goes).
- Task 17 needs task 10 (the principal reaches the services). Task 18 needs task 17.
- Tests that need several users (role tests, task 10 and 13) create them through the services of task 8.

## Out of this build (not tasks)
- Analytics (TT-009), Roadmap (TT-010) and Canvas (TT-011): they start after this change.
- Email, SSO, passkeys, SMS, self sign-up, user deletion, IP-based rate limiting: out of scope in `scope.md`. Follow-up ideas go to Ideas, not to this change.
