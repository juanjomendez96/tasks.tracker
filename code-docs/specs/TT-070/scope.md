---
title: "Scope: TT-070 Custom fields on ideas, configured per project"
summary: "Change type: feature, released as fix: (patch) per the maintainer's standing rule. Ticket: TT-070. Status: G1 approved by the maintainer on 2026-11-13 with D1-D3 as proposed, relayed by the main session; see log.md."
type: "spec"
status: "done"
tags: ["spec", "tt-070"]
aliases: ["TT-070"]
related: []
updated: 2026-11-13
---

# Scope: TT-070 Custom fields on ideas, configured per project

_Change type: feature, released as `fix:` (patch) per the maintainer's standing rule. Ticket: TT-070. Status:
G1 approved by the maintainer on 2026-11-13 with D1-D3 as proposed, relayed by the main session; see log.md._

## Problem
Custom fields exist only for tasks (`Task.fields`, validated against the project's field definitions). Ideas
have fixed properties (impact, effort, tags, inventor) and a project cannot add what matters to it about an
idea (customer, source, estimated value).

## Goal
Project admins define custom fields that apply to tasks, to ideas, or to both, in Settings → Custom fields.
Every idea of the project shows and edits them in its dialog like a task's fields, and REST and MCP read and
write them.

## Decisions (approved at G1)
| # | Question | Decision |
|---|---|---|
| D1 | Shared or separate definitions | One set of definitions with `applies_to` = `tasks` / `ideas` / `both`. Existing definitions mean `tasks` (column default), so every task keeps working unchanged. |
| D2 | Promotion | Promoting an idea copies, to each task it creates, the values whose definition applies to `both` (and which still validate). |
| D3 | Filters | No filtering of ideas by custom field; a follow-up idea. |

Decisions made while building (within D1-D3):
| # | Question | Decision |
|---|---|---|
| D4 | Narrowing or deleting a definition | The values stored where the definition no longer applies are removed (deleting also strips ideas), like deleting a task field today; the Settings UI asks first. |
| D5 | Show on cards | Stays a task-card setting; an `ideas`-only field ignores it. |
| D6 | Who writes | Idea fields follow the idea: `write` on the project for the values, `administer` for the definitions. |

## In scope
Backend (model, migration, `services/fields.py`, `services/ideas.py`, schemas, MCP), Settings → Custom fields
("Applies to"), the idea dialog's right rail, docs (README, CLAUDE.md, `docs/data-model.md`,
`docs/mcp-tools.md`), tests and evidence.

## Out of scope
Filtering or sorting ideas by field (D3); fields on the ideas list rows or board cards; separate position
ordering per kind; fields on canvas notes; copying values from a task back to an idea; analytics by idea field;
column rules about idea fields.

## Affected software items
| Item | Safety class | How it is affected |
|---|---|---|
| Backend API (`services/fields.py`, `services/ideas.py`, schemas) | A | New validated value store on ideas, `applies_to` on definitions. |
| MCP server | A | `fields` on `add_idea`/`update_idea`, `applies_to` on `define_field`/`update_field`. |
| Database | A | Migration: `field_definitions.applies_to`, `ideas.fields`. |
| Frontend (Settings, idea dialog) | A | Applies-to control, Details section. |

## Regulatory impact screen
| Question | Answer | Notes |
|---|---|---|
| Can this change affect patient safety or a clinical output? (ISO 14971) | no | Not a medical device. |
| Does it change how personal or health data is collected, stored, shared or deleted? (GDPR) | no | Free text a project admin chooses to add; same access as the idea. |
| Does it touch authentication, authorization, secrets, network exposure or logging? (ISO 27001) | no | Same `permissions.authorize` checks; no new route. |
| Does it create, change or delete a GxP record or its audit trail? (ALCOA+) | no | A change is an `updated` history row. |
| Does it add or update third-party software (SOUP)? (IEC 62304) | no | |
| Does it change user-facing behavior, labeling or instructions for use? | yes | Settings, idea dialog; docs updated. |

## Safety impact
None (class A).
