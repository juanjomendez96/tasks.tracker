---
title: "Scope: TT-046 ⌘K search: find tasks, ideas, boards and pages by title, key or text, within the user's access"
summary: "Change type: new behaviour, released as fix: (patch) per the maintainer's standing rule. Ticket: TT-046. Status: G1 approved by the main session on the maintainer's behalf (delegation, 2026-11-07); see log.md."
type: "spec"
status: "done"
tags: ["spec", "tt-046"]
aliases: ["TT-046"]
related: []
updated: 2026-11-07
---

# Scope: TT-046 ⌘K search: find tasks, ideas, boards and pages by title, key or text, within the user's access

_Change type: new behaviour, released as `fix:` (patch) per the maintainer's standing rule. Ticket: TT-046.
Status: G1 approved by the main session on the maintainer's behalf (delegation, 2026-11-07); see log.md._

## Goal
The ⌘K / Ctrl+K palette finds tasks (by key, title or words in their text) and ideas (by title) as you
type, next to the projects, boards and pages it already lists, so a task can be opened without knowing
its board. Nothing outside the person's access ever appears: the server decides with
`permissions.visible_clause`, like everywhere else.

## Problem report
N/A (new behaviour).

## Decisions (the ticket's open points; delegated by the maintainer to the main session, which gave these defaults)
| # | Question | Decision |
|---|---|---|
| D1 | Typo tolerance (`pg_trgm`) | No. No extension, no ADR. |
| D2 | `in:<project>` or `#tag` prefixes | No (YAGNI). |
| D3 | "Show all in search" results page | No. Each group shows at most 5 rows. |
| D4 | Matching while typing | The last word is a prefix (`to_tsquery` with `:*`), earlier words whole, all required; plus a case-insensitive title substring fallback (`ILIKE`). |
| D5 | Key forms | `TT-31`, `tt-031`, `tt031` anywhere; a bare number (`31`) inside the current project. |
| D6 | Ranking | Key match first, then the current project, then a title match, then text rank, then the most recently updated. |
| D7 | Speed | A GIN expression index on the task text, migration `0020_task_search_index`. |
| D8 | Pages group | Includes My work (`/me`); the personal project appears through `visible_clause` like any project. |
| D9 | MCP | No new tool: MCP already has `search_tasks` and `list_ideas`; the route gets a reason in `test_mcp_coverage.py`. |

Decisions taken inside the scope by the building agent (recorded for G4):
| # | Question | Decision |
|---|---|---|
| D10 | Archived projects | Their tasks and ideas are not searched, as the palette does not list archived projects. |
| D11 | A `project` hint the person cannot see | Ignored: the answer is the same as without a hint (no 404, nothing to tell apart). |
| D12 | Key without a dash (`tt031`) | Recognised when the project key ends in a letter; keys with trailing digits need the dash. The change is in `tasks.key_condition`, so MCP `get_task` and the board filter accept it too. |
| D13 | Recent | The last 5 tasks whose dialog this person opened in this browser, in `localStorage` under a key per account (`tt.recent.<username>`), every access guarded. |
| D14 | Minimum input | The palette asks the server from 2 characters, or from 1 when the input is a number. |
| D15 | Very large numbers in a key (`TT-99999999999`) | Not a key (the number column is 32-bit): no error, no match. |

## In scope
- `GET /api/search?q=&project=&limit=` (`services/search.py`): tasks and ideas, grouped, at most `limit`
  (default 5, at most 20) of each, with just what a row needs.
- `tasks.key_condition` accepts `tt031`; a shared indexed text expression used by `search_tasks` too.
- Migration `0020_task_search_index` (GIN on `to_tsvector('simple', title || ' ' || description || ' ' || output)`).
- The palette (`features/projects/CommandPalette.tsx`): Recent on empty input, then server groups
  (Tasks, Ideas) and client groups (Boards and projects, Pages), keyboard navigation, Enter opens.
- Pages listed only where the person may open them (Analytics and Roadmap: project admins; Users:
  application admins; Security events: application admins and auditors).
- Tests per role on the server; Playwright with evidence; README, CLAUDE.md, `docs/mcp-tools.md` unchanged
  unless a tool changes (none does).

## Out of scope
- Searching comments, canvas notes, sessions, custom field values or people.
- Fuzzy or typo search (`pg_trgm`), saved searches, a results page, query prefixes.
- A new MCP tool; changes to the board filter's whole-word search beyond sharing the indexed expression.
- Revalidating Recent entries against the server (they are what this person opened in this browser).

## Affected software items
| Item | Safety class | How it is affected |
|---|---|---|
| Backend API | A | new read-only route and service; `key_condition` accepts one more form |
| MCP server | A | none (no tool change); `get_task` accepts `tt031` through `key_condition` |
| Frontend | A | new palette component replacing the inline one in `Sidebar.tsx`; Recent in `localStorage` |
| Database | A | one new GIN expression index (no data change) |

## Regulatory impact screen
| Question | Answer | Notes |
|---|---|---|
| Can this change affect patient safety or a clinical output? (ISO 14971) | no | |
| Does it change how personal or health data is collected, stored, shared or deleted? (GDPR) | yes | task and idea titles are shown in search results and kept in the browser's Recent list (RISK-TT-046-01, -03) |
| Does it touch authentication, authorization, secrets, network exposure or logging? (ISO 27001) | yes | a new read route filtered by `visible_clause` (RISK-TT-046-01, -02) |
| Does it create, change or delete a GxP record or its audit trail? (ALCOA+) | no | read only |
| Does it add or update third-party software (SOUP)? (IEC 62304) | no | cmdk is already a dependency |
| Does it change user-facing behavior, labeling or instructions for use? | yes | the palette; README |

## Safety impact
No clinical function. The two "yes" answers are confidentiality: analysed in risk.md.
