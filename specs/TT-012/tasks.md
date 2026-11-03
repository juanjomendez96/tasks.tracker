# Tasks: TT-012

_Ordered. Each task is one red-green-refactor cycle and one commit (`fix(TT-012): <what>`). Only what is listed here gets built. Status: waiting for G1 and G2+G3._

| # | Task | Requirements | Tests | Status |
|---|---|---|---|---|
| 1 | `users.remove_user` and `POST /users/{id}/remove`: disable, drop memberships, end sessions, revoke tokens, one event; refusals | REQ-TT-012-01, REQ-TT-012-02, REQ-TT-012-03, REQ-TT-012-04 | TEST-TT-012-01, TEST-TT-012-02, TEST-TT-012-03, TEST-TT-012-04 | todo |
| 2 | Restore through `PATCH disabled=false` comes back with no projects | REQ-TT-012-05 | TEST-TT-012-05 | todo |
| 3 | `UserOut.projects` | REQ-TT-012-06 | TEST-TT-012-06 | todo |
| 4 | `member_candidates` service and route | REQ-TT-012-07 | TEST-TT-012-07 | todo |
| 5 | Users page: search, Show removed, project chips; rows open the user panel | REQ-TT-012-09, REQ-TT-012-10 | TEST-TT-012-09, TEST-TT-012-10 | todo |
| 6 | User panel: projects, add to several, remove from project and from the application with confirmations, restore, last-admin hints | REQ-TT-012-08, REQ-TT-012-11, REQ-TT-012-14, REQ-TT-012-05 | TEST-TT-012-08, TEST-TT-012-11, TEST-TT-012-14 | todo |
| 7 | Access view | REQ-TT-012-12, REQ-TT-012-14 | TEST-TT-012-12 | todo |
| 8 | Members: picker, confirm removal, last-admin hint | REQ-TT-012-13, REQ-TT-012-08, REQ-TT-012-14 | TEST-TT-012-13 | todo |
| 9 | Docs: CLAUDE.md, README, docs/architecture.md (auth section); traceability matrix | all (documentation) | none (trace check) | todo |

## Test plan
| Test | Kind | Verifies |
|---|---|---|
| TEST-TT-012-01 | pytest | REQ-TT-012-01: memberships, board overrides, sessions, tokens gone; old cookie and token get 401; history keeps the name; non-admin 403 |
| TEST-TT-012-02 | pytest | REQ-TT-012-02: only admin of a project → 422 naming it, nothing changed |
| TEST-TT-012-03 | pytest | REQ-TT-012-03: self and last enabled admin → 422 |
| TEST-TT-012-04 | pytest | REQ-TT-012-04: one `user.removed` event with ids only |
| TEST-TT-012-05 | pytest | REQ-TT-012-05: restore → enabled, no memberships |
| TEST-TT-012-06 | pytest | REQ-TT-012-06: projects with role, invisible projects left out |
| TEST-TT-012-07 | pytest | REQ-TT-012-07: candidates exclude members and disabled; 404 non-member, 403 editor |
| TEST-TT-012-08 | e2e | REQ-TT-012-08: cancel sends nothing; confirm text |
| TEST-TT-012-09 | e2e | REQ-TT-012-09: search, Show removed, chips |
| TEST-TT-012-10 | e2e | REQ-TT-012-10: panel holds every account action |
| TEST-TT-012-11 | e2e | REQ-TT-012-11: add to two projects at once |
| TEST-TT-012-12 | e2e | REQ-TT-012-12: grant and remove from the Access view |
| TEST-TT-012-13 | e2e | REQ-TT-012-13: pick a person in Members |
| TEST-TT-012-14 | e2e | REQ-TT-012-14: last-admin controls disabled with the reason |
