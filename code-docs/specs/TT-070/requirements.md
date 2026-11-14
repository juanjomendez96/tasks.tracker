---
title: "Requirements: TT-070"
summary: "Requirements of TT-070: A definition says what it applies to; Idea values are validated and merged like a task's; Idea values follow the idea's access and 6 more."
type: "spec"
status: "done"
tags: ["spec", "tt-070"]
aliases: ["TT-070"]
related: []
updated: 2026-11-13
---

# Requirements: TT-070

_EARS wording. Status: G2 approved 2026-11-13. Total: 9 requirements._

### REQ-TT-070-01: A definition says what it applies to
- **Statement:** The system shall store on each custom field definition what it applies to (`tasks`, `ideas` or `both`, default `tasks`), let project admins set it when they create or change a field, and give a task only the values of the definitions that apply to tasks.
- **Type:** functional
- **Source:** ticket "Configuration"; scope D1
- **Acceptance criteria:**
  - A field created without `applies_to` applies to tasks; an `ideas` field is not in the board view's `fields`, is refused as a task value (unknown field) and is not offered by column rules; a non-admin cannot create or change one.

### REQ-TT-070-02: Idea values are validated and merged like a task's
- **Statement:** WHEN an idea is created or updated with `fields`, the system shall validate each value against the definitions that apply to ideas, refuse an unknown key or a bad value, merge the given keys into the idea's stored values and clear a key whose value is null.
- **Type:** functional
- **Source:** ticket "Configuration", "API and MCP"
- **Acceptance criteria:**
  - Same types and messages as task fields; a `tasks`-only key is unknown on an idea; a second update leaves the other keys; null removes a key; `get` and `list` return `fields`.

### REQ-TT-070-03: Idea values follow the idea's access
- **Statement:** The system shall let only a member who may write on the project set idea field values, show them to every member who can see the idea, and answer 404 for a project the caller cannot see.
- **Type:** security
- **Source:** scope D6; CLAUDE.md access rules
- **Acceptance criteria:**
  - A reader gets a refusal on `PATCH /ideas/{id}` with `fields`; an outsider gets 404; an editor succeeds.

### REQ-TT-070-04: A change of idea fields is one history row
- **Statement:** WHEN an update really changes idea field values, the system shall record one `updated` activity row naming the field keys changed, and shall record none when the values are the same.
- **Type:** functional
- **Source:** ticket "each change is one PATCH of that field and one history row"
- **Acceptance criteria:**
  - Setting a field adds one row with `fields: [key]`; sending the same value again adds none.

### REQ-TT-070-05: Narrowing or deleting a field removes the values it no longer covers
- **Statement:** WHEN a definition is deleted, or its `applies_to` changes so it no longer covers tasks or ideas, the system shall remove its key from the stored values of the tasks or ideas of that project it no longer covers.
- **Type:** functional
- **Source:** scope D4
- **Acceptance criteria:**
  - `both` -> `tasks` strips ideas only; `both` -> `ideas` strips tasks only; delete strips both; other keys stay.

### REQ-TT-070-06: Promotion copies shared values
- **Statement:** WHEN an idea is promoted, the system shall give each task created the idea's values for the definitions that apply to `both` and that still validate, and shall not copy `ideas`-only values.
- **Type:** functional
- **Source:** scope D2
- **Acceptance criteria:**
  - One task and a split into several both carry the shared value; an `ideas`-only value is absent; a select value whose option was removed is skipped and promotion still succeeds.

### REQ-TT-070-07: MCP reads and writes them
- **Statement:** The MCP server shall take `applies_to` on `define_field` and `update_field`, `fields` on `add_idea` and `update_idea`, and return `applies_to` from `list_fields` and `fields` from `get_idea` and `list_ideas`.
- **Type:** functional
- **Source:** ticket "API and MCP"
- **Acceptance criteria:**
  - Each tool is called through `mcp_helpers.call`; a refusal is a `ToolError` with the validation message; `docs/mcp-tools.md` lists the arguments.

### REQ-TT-070-08: Settings sets what a field applies to
- **Statement:** The Settings → Custom fields page shall let a project admin choose "Tasks", "Ideas" or "Tasks and ideas" when adding a field and change it on an existing field, and shall ask for confirmation before a change that removes stored values.
- **Type:** functional (UI)
- **Source:** ticket "Configuration"; scope D4
- **Acceptance criteria:**
  - An idea field defined in Settings appears in the idea dialog and not in the task dialog; narrowing asks first.

### REQ-TT-070-09: The idea dialog edits the fields in place
- **Statement:** WHILE a project has field definitions that apply to ideas, the idea dialog shall show a Details section in its right rail with each field click-to-edit, send one `PATCH` of just that field per change, let the person clear it, and show the value again after a reload.
- **Type:** functional (UI)
- **Source:** ticket "In the idea dialog"
- **Acceptance criteria:**
  - Set, clear and reload through the browser; the section is absent when the project has no idea field.
