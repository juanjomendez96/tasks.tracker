---
title: "Data model"
summary: "Every entity and how they relate: projects, boards, columns, tasks, ideas, comments, links, canvas, sessions, accounts and memberships, plus roles, task keys, subtasks, milestones and column rules."
type: "guide"
tags: ["data-model", "database"]
aliases: ["data-model", "Data model"]
related: ["[[architecture]]", "[[svc-projects]]", "[[svc-tasks]]", "[[features/users-and-roles]]"]
updated: 2026-12-30
---

# Data model

The schema is defined in [`backend/app/models.py`](../backend/app/models.py). Every table change needs an
Alembic migration in `backend/alembic/versions`, and `alembic check` during `make check` fails when the models and the
migrations disagree.

## Entities

How the main entities hang together; the tables below list every column.

```dot
digraph data_model {
  graph [fontname="Helvetica,Arial,sans-serif" fontsize=12 bgcolor="transparent" pad=0.3 nodesep=0.5 ranksep=0.6 rankdir=LR];
  node  [fontname="Helvetica,Arial,sans-serif" fontsize=11 shape=box style="rounded,filled" fillcolor="#F5F7FA" color="#94A3B8" fontcolor="#1F2937" penwidth=1.2 margin="0.2,0.1"];
  edge  [fontname="Helvetica,Arial,sans-serif" fontsize=10 color="#64748B" fontcolor="#475569" arrowsize=0.7 penwidth=1.1];

  user    [label="User" shape=oval];
  member  [label="Project / board\nmembership"];
  project [label="Project" color="#4F46E5" fillcolor="#E0E7FF" penwidth=1.6];
  board   [label="Board"];
  column  [label="Column"];
  task    [label="Task"];
  idea    [label="Idea"];
  comment [label="Comment"];
  link    [label="Task link"];
  field   [label="Field definition"];
  mile    [label="Milestone"];
  image   [label="Image"];
  log     [label="Activity log" shape=cylinder];

  user -> member -> project;
  project -> board -> column -> task;
  project -> idea -> task [label="promoted to"];
  project -> field;
  project -> mile -> task [style=dashed];
  task -> comment;
  task -> task [label="subtask"];
  task -> link [dir=none];
  task -> image;
  idea -> image;
  task -> log [style=dashed];
}
```

| Entity (table) | What it is | Main relations |
|---|---|---|
| **Project** (`projects`) | The top level: a name, a unique `key` for task keys, an accent colour, an icon, and `settings` (priority colours). A person's **personal project** has `personal_owner_id` set (unique: one each, TT-041). | has many Boards, FieldDefinitions, Tags, Tasks, Ideas, Notes, NoteGroups and ProjectMemberships; has many ClaudeSessions (optional link) |
| **Board** (`boards`) | A view of a project's work, with its own columns, saved views and column rules (`rules` JSONB, TT-056). A slug is unique per project. | belongs to a Project; has many Columns, SavedViews and BoardMemberships (overrides) |
| **Column** (`columns`) | A lane on a board: name, position, optional WIP limit, "counts as done" flag, colour. | belongs to a Board; has many Tasks |
| **Task** (`tasks`) | A unit of work, always in one column. Holds title, description, `output`, `pull_requests`, priority, `tags`, start and due dates, custom `fields`, and its position in the column. | belongs to a Column and a Project; optional parent Task (`parent_id`); optional Idea (`idea_id`); optional Milestone (`milestone_id`); optional assignee User (`assignee_id`, TT-041) |
| **TaskLink** (`task_links`) | A typed relationship between two tasks, stored once. | `source_id` and `target_id` both point at Tasks |
| **NoteGroup** (`note_groups`) | A labelled area of the canvas, with a colour, position and size. | belongs to a Project; has many Notes through `Note.group_id` |
| **Note** (`notes`) | A sticky note on the canvas: markdown text (up to 500 characters), colour, position and size, the author (`user` or `claude`) and the person who made it. A note may keep the idea or task it became. | belongs to a Project; optional NoteGroup (`group_id`); optional Idea (`became_idea_id`) and Task (`became_task_id`); has many Comments |
| **Comment** (`comments`) | A markdown comment by `user` or `claude`. It belongs to exactly one target: a Task or a Note. An `@username` in a task comment notifies that person when they can read the project (TT-059). | belongs to a Task or a Note (exactly one, checked by the database) |
| **Notification** (`notifications`, TT-059) | Something one person should look at: `kind` (only `mention` so far), the actor (`user` or `claude`, and the acting user), when it was made and when it was read. Private to its recipient; access to the task is checked when it is read ("a task you can no longer see"). Kept 90 days, pruned by the scheduler's tick. | belongs to a User (the recipient); optional Task and Comment (deleted with them) |
| **Image** (`images`, TT-071, ADR-0018) | An image pasted, dropped or picked into a task's description, output or comment, or an idea's text: a random UUID `id` (the file on the `images` volume is named by it), type (PNG, JPEG, GIF or WebP, from the bytes), size, width, height and the uploader. Every upload is re-encoded with Pillow (ADR-0019), so no EXIF or other metadata is kept. Read only through `GET /api/images/{id}` by people who can see its owner. Removing the markdown keeps it; deleting the owner (or its board or project) deletes the row and the file. Promoting an idea gives the task its own copies. | belongs to a Task or an Idea (at most one, `ON DELETE SET NULL`; `images.purge` removes ownerless rows and files) |
| **FieldDefinition** (`field_definitions`) | A custom field of a project: key, label, type, options, whether it shows on cards, and what it applies to (`applies_to`: `tasks` (default), `ideas` or `both`, TT-070). Shared by all boards of the project. | belongs to a Project; its values sit in `Task.fields` and `Idea.fields` |
| **Tag** (`tags`) | A colour for a tag name within a project. | belongs to a Project. Tasks keep their tags as plain text, not as foreign keys |
| **Milestone** (`milestones`) | A named target in a project, such as a release: name (1 to 120 characters), target date and an optional description. | belongs to a Project; has many Tasks through `Task.milestone_id` |
| **SavedView** (`saved_views`) | A named set of board filters, shown as a tab. | belongs to a Board |
| **Idea** (`ideas`) | An idea with a problem, an outcome, impact and effort scores (1-5), links, tags and a status. Its **inventor** (`inventor_id`, TT-047) is who came up with it: the creator by default, any member of the project (on a personal project only its owner); one who later loses access stays, flagged `inventor_access: false`. The list carries each idea's tasks and how many are in a done column (TT-058); "Done" is shown, never stored. Custom field values are in `fields` (JSONB, by key), validated against the definitions that apply to ideas (TT-070). | belongs to a Project; optional inventor User (`inventor_id`); a promoted idea's tasks point back with `Task.idea_id` |
| **ClaudeSession** (`claude_sessions`) | A Claude Code session: its Claude Code session id (`external_session_id`), title, summary, notes, working directory, git branch and commit, model, Claude Code version, transcript path (never content), how it started and ended, `last_active_at`, and an optional claude.ai `web_session_id`. Its status (open, ended, not closed after 12 h without activity) is computed. A background agent is a session too (TT-027): its id is the agent's `agent_id`, with `agent_type` and `parent_id`. | optional Project (an agent takes its parent's); owned by a User (`user_id`, null for sessions recorded before TT-025); optional parent ClaudeSession (`parent_id`, `ON DELETE SET NULL`); linked to Tasks through SessionTask |
| **SessionTask** (`session_tasks`) | How a session relates to a task: `created`, `worked_on` or `completed`. | links one ClaudeSession and one Task; unique per pair and relation |
| **User** (`users`) | An account: username, display name, password hash, application role, lock and disable state, and display preferences (theme and mode, TT-040). There is no email address. | has TotpCredential, RecoveryCodes, Sessions, PendingLogins, ApiTokens and memberships |
| **TotpCredential** (`totp_credentials`) | The authenticator secret of a user, encrypted, and whether enrolment is confirmed. | at most one per User |
| **RecoveryCode** (`recovery_codes`) | One of the ten single-use codes given at enrolment, stored as a hash. | belongs to a User |
| **Session** (`sessions`) | A signed-in browser session, stored as a hash, with its CSRF value and expiry. | belongs to a User |
| **PendingLogin** (`pending_logins`) | The state between the password step and the code step of sign-in. Single use, short-lived. | belongs to a User |
| **ApiToken** (`api_tokens`) | A personal token for Claude or a script: name, 8-character prefix, hash, last use, revocation. | belongs to a User |
| **ProjectMembership** (`project_memberships`) | A user's role in one project: `admin`, `editor`, `reviewer` or `auditor`. | belongs to a Project and a User |
| **BoardMembership** (`board_memberships`) | A user's role on one board, which replaces the project role there: `editor`, `reviewer` or `auditor`. | belongs to a Board and a User |
| **ActivityLog** (`activity_log`) | The history of changes: entity type and id, action, actor (`user` or `claude`), the acting account (`actor_user_id`, empty for rows written before accounts existed) and a JSON payload. Rows are append-only. | no foreign keys: it points at any row by `entity_type` and `entity_id`; `actor_user_id` points at a User |

Analytics adds no entity. It reads `activity_log`, `tasks`, `columns`, `boards`, `ideas` and `task_links`.
Done flags and WIP limits are read as they are now, and a move into a deleted column never counts as done
(see [architecture.md](architecture.md#analytics)).

Migration `0018` (TT-041) adds `tasks.assignee_id` (indexed) and `projects.personal_owner_id` (unique),
both nullable foreign keys to `users`, with no backfill.

The roadmap adds one table, `milestones`, and two columns on `tasks`. It reads `boards`, `columns`, `tasks`,
`task_links`, `ideas` and `milestones`. Nothing else is stored for it
(see [architecture.md](architecture.md#roadmap)).

The canvas adds two tables, `note_groups` and `notes`, and changes `comments`. Migration `0012_canvas`
creates the two tables and adds `comments.note_id`. It also makes `comments.task_id` nullable and adds the check
constraint `ck_comments_one_target`, which requires that exactly one of `task_id` and `note_id` is set. No
existing comment changes: each keeps its task. The downgrade refuses to run while any note comment exists.
Migration `0013_note_author` adds `notes.author_user_id`. Notes made before it have no name, and show as
"Unknown". Canvas changes are recorded in `activity_log` with the entity types `note` and `note_group`.

The diagram below shows the same entities. Solid arrows are foreign keys. Dashed arrows are links by
value, not by key.

```dot
digraph entities {
  graph [fontname="Helvetica,Arial,sans-serif" fontsize=12 bgcolor="transparent" pad=0.3 nodesep=0.5 ranksep=0.6 rankdir=LR];
  node  [fontname="Helvetica,Arial,sans-serif" fontsize=11 shape=box style="rounded,filled" fillcolor="#F5F7FA" color="#94A3B8" fontcolor="#1F2937" penwidth=1.2 margin="0.2,0.1"];
  edge  [fontname="Helvetica,Arial,sans-serif" fontsize=10 color="#64748B" fontcolor="#475569" arrowsize=0.7 penwidth=1.1];

  project  [label="Project\nkey, name, settings"];
  board    [label="Board\nslug (unique per project)"];
  column   [label="Column\nposition, wip_limit, is_done"];
  task     [label="Task\nnumber, column, parent_id,\nidea_id, milestone_id,\nstart_date, due_date, fields, tags"];
  milestone [label="Milestone\nname, target_date"];
  link     [label="TaskLink\nsource_id, target_id, type"];
  ngroup   [label="NoteGroup\ntitle, colour, x, y, width, height"];
  note     [label="Note\ntext, colour, x, y, width, height,\nauthor, author_user_id,\ngroup_id, became_idea_id, became_task_id"];
  comment  [label="Comment\nauthor, body\ntask_id or note_id (exactly one)"];
  image    [label="Image\nuuid, type, size\ntask_id or idea_id (at most one)"];
  field    [label="FieldDefinition\nkey, type, options"];
  tag      [label="Tag\nname, color"];
  view     [label="SavedView\nfilters"];
  idea     [label="Idea\nimpact, effort, status,\ninventor_id"];
  session  [label="ClaudeSession\nexternal_session_id"];
  stask    [label="SessionTask\nrelation"];
  activity [label="ActivityLog\nentity_type, entity_id, action\nactor_user_id (append-only)"];
  user     [label="User\nusername, app_role,\ndisabled_at, locked_until"];
  cred     [label="TotpCredential, RecoveryCode\nencrypted secret, hashed codes"];
  auth     [label="Session, PendingLogin, ApiToken\nhashed values, expires_at"];
  pmem     [label="ProjectMembership\nrole: admin|editor|reviewer|auditor"];
  bmem     [label="BoardMembership\nrole: editor|reviewer|auditor"];

  project -> board   [label="1..n, cascade"];
  project -> pmem    [label="1..n, cascade"];
  board   -> bmem    [label="0..n, cascade"];
  user    -> pmem    [label="0..n"];
  user    -> bmem    [label="0..n"];
  user    -> cred    [label="0..n, never deleted"];
  user    -> auth    [label="0..n, never deleted"];
  user    -> activity [label="actor_user_id", style=dashed];
  project -> field   [label="1..n, cascade"];
  project -> tag     [label="1..n, cascade"];
  project -> task    [label="1..n, cascade"];
  project -> idea    [label="1..n, cascade"];
  project -> milestone [label="0..n, cascade"];
  project -> ngroup  [label="0..n, cascade"];
  project -> note    [label="0..n, cascade"];
  ngroup  -> note    [label="group_id, set null"];
  user    -> note    [label="author_user_id"];
  user    -> idea    [label="inventor_id"];
  note    -> comment [label="note_id, cascade"];
  task    -> image   [label="task_id, set null + purge"];
  idea    -> image   [label="idea_id, set null + purge"];
  note    -> idea    [label="became_idea_id, set null"];
  note    -> task    [label="became_task_id, set null"];
  milestone -> task  [label="milestone_id, set null"];
  project -> session [label="0..n, set null"];
  board   -> column  [label="1..n, cascade"];
  board   -> view    [label="1..n, cascade"];
  column  -> task    [label="1..n, cascade"];
  task    -> task    [label="parent_id (subtasks), set null"];
  task    -> link    [label="source_id / target_id, cascade"];
  task    -> comment [label="task_id, cascade"];
  idea    -> task    [label="idea_id, set null"];
  session -> stask   [label="cascade"];
  task    -> stask   [label="cascade"];
  field   -> task    [label="values in fields JSON", style=dashed];
  tag     -> task    [label="colour only; tags are text", style=dashed];
  activity -> task   [label="entity_type + entity_id", style=dashed];
}
```

The foreign keys delete as follows. Deleting a project removes its boards, fields, tags, tasks, ideas and
memberships. Deleting a board or a column removes its tasks, so the services refuse that unless the caller
says where the tasks go (see [architecture.md](architecture.md)). Deleting a parent task keeps its subtasks.
Deleting a project also removes its notes and note groups. Deleting a note removes its comments. Deleting a
note group keeps its notes, which become ungrouped (`group_id` set to null). Deleting a note keeps the idea or
task it became.
Users are never deleted: a disabled account keeps its history, so every row still names who did it.

## Roles

Access is decided in `backend/app/services/permissions.py`, the only module that decides it. Services call
it with the principal of the request. This section lists the rules that the data encodes.

### Application roles

Stored on the user (`users.app_role`). They apply to the whole instance.

| Role | What it can do |
|---|---|
| `admin` | Manage accounts (create, change role, disable, reset passwords and authenticators), create projects, read the security events. Has no project role of its own: it sees a project only through a membership. |
| `user` | Work in the projects where it has a membership, with the role the membership gives. |
| `auditor` | Read every project, and the security events. It is an auditor of every project without a membership row. It cannot change anything, and it cannot start or change Claude sessions. |

### Project and board roles

Stored as memberships. A project admin manages them in the project's members settings.

| Level | Role | What it can do |
|---|---|---|
| Project | `admin` | Everything in the project: members, project settings, boards, columns, custom fields, tag colours. |
| Project | `editor` | Create and change content: tasks, subtasks, ideas, links, saved views and task output. |
| Project | `reviewer` | Read, and comment on tasks. |
| Project | `auditor` | Read only. |
| Board | `editor`, `reviewer`, `auditor` | Replaces the project role on that board only. There is no board admin role: board structure stays with project admins. |

The rules that follow from the tables:

- The role of a person on a board is the board override if one exists. Otherwise it is the project
  membership. Otherwise it is `auditor` for an application auditor. Otherwise the person has no role.
- A project the person has no role on does not exist for them. The API and MCP answer "not found", the same
  answer as for a project that does not exist (404). A role that is too low gets "forbidden" (403), except on Analytics and scheduled reports, which
  answer "not found" (404) to anyone who is not a project admin (TT-036).
- Application auditors get no membership rows. Removing the application role ends their access at once.
- Only application admins create projects. Naming a first project admin is optional; without one the
  project starts with no members (TT-026).
- Application admins manage the members of every project (list, add, change, remove: `get_project_for_access`
  in `services/projects.py`), even without a role in it; that does not let them read its content. A project
  may have no project admin.
- Claude sessions that belong to no project can be used by anyone except application auditors, who only read them.
- A **personal project** (`projects.personal_owner_id`, TT-041, [ADR-0012](adr/0012-personal-projects-are-visible-only-to-their-owner.md))
  belongs to one person. `permissions.project_role` checks it first: the owner is its project admin, and
  nobody else has any role there, whatever memberships exist, application admins and application auditors
  included (404 everywhere, never listed). The owner holds no membership row. It is made on first use
  (`GET /api/me/personal`, or the project reference `personal`, which always means the caller's own): name
  "Personal", slug `personal-<username>`, a key from the username, one board with the default columns. It
  has no members or board roles, cannot be deleted or archived, has no People tab, and the first admin's
  grant to every project and the Administration page's project list skip it. Normal projects cannot take the slug
  `personal`.
- A task has at most one **assignee** (`tasks.assignee_id`, TT-041): someone with an enabled account who may
  write on the task's board (`permissions.writers`: editors and admins after board overrides; the owner on
  a personal project). An assignee who later loses access stays assigned; task responses then carry
  `assignee_access: false`. Each change is an `assigned` row in the history.
- **My work** (`GET /api/me/tasks`, `services/my_work.py`, read only) lists the tasks assigned to the caller
  in projects they can see now (`visible_clause`) plus their personal project's tasks, each with the
  columns column rules refuse it (`refused`). Home's My tasks block shows it.
- **Home** (`GET /api/me/home`, `services/home.py`, TT-064) sums it up: highlights of those open tasks, one
  card per project the caller is a member of (Analytics numbers for its admins only), the latest changes by
  others to their tasks, and their mentions; since TT-065 also the caller's own numbers (tasks assigned to
  them first done per week, lead time, ideas turned into tasks, all from Analytics' functions), their open
  ideas and their open Claude sessions (owner only). Nothing new is stored. The time of each person's last visit to each project (a board
  of it loaded in the app) is `users.preferences.last_seen`, `{project id: time}`, written by one SQL merge;
  the preferences API neither shows nor takes it.
- **Search** (`GET /api/search`, `services/search.py`, read only, TT-046) returns tasks and ideas of the
  non-archived projects the caller can see (`visible_clause`). Task text search uses the GIN expression
  index `ix_tasks_search` on `to_tsvector('simple', title || ' ' || description || ' ' || output)`.
- A subscriber receives a project's live events only while it may see the project (see
  [architecture.md](architecture.md)).

## Accounts and security records

| Table | What it holds | Notes |
|---|---|---|
| `users` | Username, display name, Argon2id password hash, `app_role`, `must_change_password`, `disabled_at`, `failed_sign_ins`, `locked_until`, `preferences` (JSONB: `theme`, `mode`; empty means Soft studio and System; `last_seen`, Home's last visit per project, TT-064) | Username unique without regard to case; three to forty characters. |
| `totp_credentials` | Encrypted TOTP secret (AES-GCM), `confirmed_at`, `last_used_step` | At most one per user. An unconfirmed row is replaced when the user enrols again. `last_used_step` stops a code being used twice. |
| `recovery_codes` | `code_hash` (SHA-256), `used_at` | Ten rows for each confirmed enrolment. |
| `sessions` | `token_hash` (SHA-256), `csrf_hash`, `created_at`, `expires_at` (12 hours) | Deleted on sign-out, disable, authenticator reset and expiry. |
| `pending_logins` | `token_hash`, `expires_at` (5 minutes), `used_at` | Single use. |
| `api_tokens` | `name`, `token_prefix` (first 8 characters), `token_hash`, `expires_at`, `last_used_at`, `revoked_at` | The value is shown once; only the prefix is shown afterwards. |

Migration `0010_accounts_and_roles` creates these tables, adds `activity_log.actor_user_id` and creates the
trigger that makes `activity_log` append-only. It changes no existing row. Its downgrade removes them again,
which is only safe before any change is made after the migration.

Security events are rows of `activity_log`, with the entity types `user`, `session`, `api_token` and
`membership`. Their actions include `auth.signed_in`, `auth.failed`, `auth.locked`, `auth.signed_out`,
`auth.enrolled`, `auth.recovery_used`, `auth.mfa_reset`, `auth.password_changed`, `token.created`,
`token.revoked`, `user.created`, `user.role_changed`, `user.disabled`, `user.password_reset`,
`membership.changed` and `membership.removed`. Their payloads hold ids, role names and reasons, never a
password, a code, a token or a secret.

## Task keys

A task's key is the project's key, a dash and the task number padded to three digits: `TT-001`.

- `Project.key` is short (up to 10 characters) and unique across projects. It is derived from the project
  name when the project is created, unless a key is given. You can change it in the project's settings.
- `Task.number` counts per project, not per board, so a task keeps its number when it moves to another board.
- Each project has a `task_counter`. A new task takes the next number from it, and a number is never reused
  after a task is deleted.
- The key is computed (`Task.key`) from the project's key and the number. Renaming the project key renames
  every task key with it, because nothing stores the key on the task.
- The database enforces that a number is unique within a project.

REST routes use the numeric task id. The MCP tools and the search box also accept a key, for example
`TT-001` or `tt-1`. The lookup is in `services/tasks.py` (`resolve_id` and `key_condition`).

## Subtasks

A subtask is a task whose `parent_id` points at another task. The rules are enforced by the service:

- One level only. A subtask cannot have subtasks, and a task that has subtasks cannot become a subtask.
- The parent and the subtask must be in the same project. A task cannot be its own parent.
- A subtask can sit on any board of the project, in any column. It has its own key, priority, fields,
  links and comments.
- Deleting the parent does not delete its subtasks. `parent_id` is set to null, and they become normal tasks.
- Nothing completes the parent automatically. The parent shows `subtasks_done` of `subtask_count`, where a
  subtask counts as done when its column is marked "counts as done".

## Milestones and dates

A milestone is a named target of one project, such as a release. Migration `0011_roadmap` creates the
`milestones` table and adds `tasks.start_date` and `tasks.milestone_id`. It changes no existing row.

- `Task.start_date` is optional. The roadmap starts a task's bar there, or on the day the task was created
  when there is no start date. A start date cannot be after the due date (the service answers 422, naming
  both dates).
- Start, due and milestone target dates lie between 1900 and 2199 (TT-073, `services/dates.py`): anything
  else is refused with "Dates must be between 1900 and 2199" (422, or a ToolError over MCP). Only the dates
  being set are checked, so an older row outside that range can still be edited and fixed.
- `Task.milestone_id` points at a milestone of the same project, or is null. A task has at most one
  milestone. The database enforces the foreign key, and the service enforces the project.
- Deleting a milestone keeps its tasks: `milestone_id` is set to null (`ON DELETE SET NULL`).
- Deleting a project removes its milestones.
- Only project admins create, change or delete milestones, and only project admins set a task's milestone.
  Every reader of the task sees the milestone it has. Editors can still set start dates.
- Each change to a start date, a due date or a milestone is one history entry. A milestone's name is what
  the history shows.

## Column rules

A board's column rules (TT-056, ADR-0014) are one JSONB value, `boards.rules` (migration `0021`, default
`{}`): `{rule id: {"columns": [column ids], "value": ...}}`. A rule that is off is absent. The 19 rule ids
and their values live in `RULES` of `services/column_rules.py`; a save (`PUT /api/boards/{id}/rules`,
project admins) is validated against the board's columns, the project's custom fields and the roles, and
recorded as one `rules_changed` activity row (TT-067: its `diff` lists the rules turned on with their
columns and value, the columns added and removed and the value before and after, and the rules turned off,
with column names as they were; `GET /api/boards/{id}/rules/changes` lists a board's latest). Deleting a column removes it from every rule (and from
`allowed_from` sources); a rule left empty is removed. A deleted custom field is ignored by the field rule.
`TaskOut.refused` is not stored: the board response computes it for the viewer.

## Links

A relationship between two tasks is stored once, as a row in `task_links` with a `source_id`, a `target_id`
and a canonical `type`. The database rejects a row that points a task at itself, and it rejects a duplicate
of the same source, target and type.

The stored types are `relates_to`, `blocks`, `causes`, `duplicates` and `follows_up`. The API speaks in
perspective kinds, which describe the link from one task:

| Kind (as seen from a task) | Stored as | Read from the other side as |
|---|---|---|
| `relates_to` | `relates_to` | `relates_to` |
| `blocks` | `blocks` (task is the source) | `blocked_by` |
| `causes` | `causes` (task is the source) | `caused_by` |
| `duplicates` | `duplicates` (task is the source) | `duplicated_by` |
| `follows_up` | `follows_up` (task is the source) | `followed_up_by` |

`relates_to` is symmetric, so a pair of tasks has one row whichever way it was created. The other four
kinds read in the perspective of the task that is the target of the stored row. Links stay within one
project. `services/links.py` holds the mapping. Clients link once, and the other task shows the inverse.
