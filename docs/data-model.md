# Data model

The schema is defined in [`backend/app/models.py`](../backend/app/models.py). Every table change needs an
Alembic migration in `backend/alembic/versions`, and `alembic check` in CI fails when the models and the
migrations disagree.

## Entities

| Entity (table) | What it is | Main relations |
|---|---|---|
| **Project** (`projects`) | The top level: a name, a unique `key` for task keys, an accent colour, an icon, and `settings` (priority colours). | has many Boards, FieldDefinitions, Tags, Tasks and Ideas; has many ClaudeSessions (optional link) |
| **Board** (`boards`) | A view of a project's work, with its own columns and saved views. A slug is unique per project. | belongs to a Project; has many Columns and SavedViews |
| **Column** (`columns`) | A lane on a board: name, position, optional WIP limit, "counts as done" flag, colour. | belongs to a Board; has many Tasks |
| **Task** (`tasks`) | A unit of work, always in one column. Holds title, description, `output`, `pull_requests`, priority, `tags`, due date, custom `fields`, and its position in the column. | belongs to a Column and a Project; optional parent Task (`parent_id`); optional Idea (`idea_id`) |
| **TaskLink** (`task_links`) | A typed relationship between two tasks, stored once. | `source_id` and `target_id` both point at Tasks |
| **Comment** (`comments`) | A markdown note on a task, by `user` or `claude`. | belongs to a Task |
| **FieldDefinition** (`field_definitions`) | A custom field of a project: key, label, type, options, whether it shows on cards. Shared by all boards of the project. | belongs to a Project; its values sit in `Task.fields` |
| **Tag** (`tags`) | A colour for a tag name within a project. | belongs to a Project. Tasks keep their tags as plain text, not as foreign keys |
| **SavedView** (`saved_views`) | A named set of board filters, shown as a tab. | belongs to a Board |
| **Idea** (`ideas`) | An idea with a problem, an outcome, impact and effort scores (1-5), links, tags and a status. | belongs to a Project; a promoted idea's tasks point back with `Task.idea_id` |
| **ClaudeSession** (`claude_sessions`) | A Claude Code session: its external id, title, summary, notes, working directory, branch and model. | optional Project; linked to Tasks through SessionTask |
| **SessionTask** (`session_tasks`) | How a session relates to a task: `created`, `worked_on` or `completed`. | links one ClaudeSession and one Task; unique per pair and relation |
| **ActivityLog** (`activity_log`) | The history of changes: entity type and id, action, actor (`user` or `claude`) and a JSON payload. | no foreign keys: it points at any row by `entity_type` and `entity_id` |

The diagram below shows the same entities. Solid arrows are foreign keys. Dashed arrows are links by
value, not by key.

```dot
digraph entities {
  rankdir=LR;
  node [shape=box, style="rounded", fontname="Helvetica", fontsize=11];
  edge [fontname="Helvetica", fontsize=9];

  project  [label="Project\nkey, name, settings"];
  board    [label="Board\nslug (unique per project)"];
  column   [label="Column\nposition, wip_limit, is_done"];
  task     [label="Task\nnumber, column, parent_id,\nidea_id, fields, tags"];
  link     [label="TaskLink\nsource_id, target_id, type"];
  comment  [label="Comment\nauthor, body"];
  field    [label="FieldDefinition\nkey, type, options"];
  tag      [label="Tag\nname, color"];
  view     [label="SavedView\nfilters"];
  idea     [label="Idea\nimpact, effort, status"];
  session  [label="ClaudeSession\nexternal_session_id"];
  stask    [label="SessionTask\nrelation"];
  activity [label="ActivityLog\nentity_type, entity_id, action"];

  project -> board   [label="1..n, cascade"];
  project -> field   [label="1..n, cascade"];
  project -> tag     [label="1..n, cascade"];
  project -> task    [label="1..n, cascade"];
  project -> idea    [label="1..n, cascade"];
  project -> session [label="0..n, set null"];
  board   -> column  [label="1..n, cascade"];
  board   -> view    [label="1..n, cascade"];
  column  -> task    [label="1..n, cascade"];
  task    -> task    [label="parent_id (subtasks), set null"];
  task    -> link    [label="source_id / target_id, cascade"];
  task    -> comment [label="1..n, cascade"];
  idea    -> task    [label="idea_id, set null"];
  session -> stask   [label="cascade"];
  task    -> stask   [label="cascade"];
  field   -> task    [label="values in fields JSON", style=dashed];
  tag     -> task    [label="colour only; tags are text", style=dashed];
  activity -> task   [label="entity_type + entity_id", style=dashed];
}
```

The foreign keys delete as follows. Deleting a project removes its boards, fields, tags, tasks and ideas.
Deleting a board or a column removes its tasks, so the services refuse that unless the caller says where
the tasks go (see [architecture.md](architecture.md)). Deleting a parent task keeps its subtasks.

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
