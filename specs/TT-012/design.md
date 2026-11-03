# Design: TT-012

_Class A: short._

## Approach
Backend: one new service function `users.remove_user` and route `POST /api/users/{id}/remove`; restore is the
existing `PATCH /api/users/{id}` with `disabled: false`. `UserOut` gains `projects` (memberships visible to the
caller). `memberships.member_candidates` and `GET /api/projects/{id}/member-candidates` serve the picker. All rules
live in the services. Frontend: the Users page becomes a toolbar (search, "Show removed", People | Access) over
either the people table or the access table; a row opens `UserPanel` (a dialog) with three sections: Account,
Projects (role per project, add to several), Remove. Members uses a picker and confirmations. Grants and
removals from the new screens reuse the existing members API.

```dot
digraph tt012 {
  rankdir=LR; node [shape=box];
  ui [label="Users page\nUserPanel, AccessTable\nclass A"];
  mem [label="Settings → Members\npicker, confirm\nclass A"];
  api [label="routers\nusers.py, projects.py\nclass A"];
  svc [label="services\nusers.remove_user\nmemberships.member_candidates\nclass A"];
  db [label="PostgreSQL\nno schema change\nclass A"];
  ui -> api [label="POST /users/{id}/remove\nGET /users (projects)\nmembers API"];
  mem -> api [label="GET /projects/{id}/member-candidates"];
  api -> svc; svc -> db;
}
```

## Decisions
| Decision | Rationale | Rejected alternatives (one line each) | ADR |
|---|---|---|---|
| `POST /users/{id}/remove`, not `DELETE` | The row stays (D1); `DELETE` would promise a delete. | `PATCH disabled` with a flag: hides a destructive step in an update. | |
| Removal in one transaction, refused as a whole | REQ-02/03 must change nothing on refusal. | Remove what is possible and report the rest: leaves a half-removed account. | |
| `UserOut.projects` limited to visible projects | Same visibility rule as everywhere (`visible_clause`). | All projects for app admins: app admins are not members of everything. | |
| Bulk grant as several calls of the existing members API | No new endpoint; each grant is authorised as today. | A bulk endpoint: more code for a handful of projects (YAGNI). | |
| User panel as a `Dialog` (size `lg`) | Reuses the dialog component and its motion. | A side drawer: new component. | |
| Last-admin hints computed in the UI from data it already has | Only for display; the server stays the authority. | A "can remove" flag per row from the server: more API for a hint. | |

## Software items and interfaces
| Item | Change | Interface / contract | Requirements |
|---|---|---|---|
| `services/users.py` | `remove_user(db, principal, user_id)`; `_out` adds projects | `UserOut.projects: list[UserProject]` | REQ-TT-012-01 to 06 |
| `api/users.py` | route | `POST /api/users/{id}/remove` → `UserOut` | REQ-TT-012-01 to 04 |
| `services/memberships.py` | `member_candidates(db, principal, project_id)` | `list[CandidateOut]` (id, username, display_name) | REQ-TT-012-07 |
| `api/projects.py` | route | `GET /api/projects/{id}/member-candidates` | REQ-TT-012-07 |
| `features/admin/Users.tsx` | toolbar, people table with chips, Access view | | REQ-TT-012-09, 12, 14 |
| `features/admin/UserPanel.tsx` (replaces `ProjectAccess.tsx`) | account, projects, add to several, remove | | REQ-TT-012-08, 10, 11, 14 |
| `features/settings/Members.tsx` | picker, confirm removal, last-admin hint | | REQ-TT-012-08, 13, 14 |

## SOUP changes
N/A.
