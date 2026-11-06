# Scope: TT-036 Analytics is for project admins only, People included

_Change type: bug fix (released as `fix:`, patch). Ticket: TT-036. Status: draft for gate G1._
_Shares one branch (`fix/tt-033-036-copy-ports-ci-analytics`) and one PR with TT-033, TT-034 and TT-035, at the
maintainer's request, to save GitHub Actions minutes. Built second, after TT-034._

## Goal
Only project admins see a project's Analytics, in the UI and from the server, People tab included. This
reverses TT-024's "every member sees their own People row" (maintainer's decision, 2026-11-06: "Admins
only, fully").

## Problem report
- **Observed:** a project editor sees the Analytics link in the project header and, on the page, the
  People tab with their own row. `ProjectLayout.tsx:93` shows the link to any member while
  `settings.people_metrics` is on; `AnalyticsPage.tsx:129-131` gives non-admins the People tab;
  `services/people.py` (`_access`, `items_for`) lets any member read their own row and drill-down.
- **Expected:** editors, reviewers and auditors see no Analytics link; opening `/p/<slug>/analytics`
  shows "Analytics is for project admins."; every People read (`GET /analytics/people`, the person drill
  kinds, MCP `get_people`) is refused for them, own row included. Admins keep every tab.
- **How to reproduce:** as an admin, add a user to a project as editor; sign in as that user and open
  the project: the Analytics link is in the header and People shows their row.

## Decisions (proposals, to confirm at G1)
| # | Question | Options | Proposal |
|---|---|---|---|
| D1 | Status code for a non-admin **member** on People. The ticket says "404, the same as Analytics today", but Analytics today answers **403** to a member below admin (editor, reviewer, auditor, and an application admin who is only an editor) and **404** to a non-member (`permissions.authorize`; `test_analytics.py:230-238`, `test_analytics_flow.py`, `test_analytics_blockers.py`). | (a) People uses `authorize(..., "administer")` like every other analytics read: 403 to members, 404 to outsiders; (b) People answers 404 to every non-admin, the rest of Analytics keeps 403 (two rules side by side); (c) 404 to every non-admin on all of Analytics (changes the TT-009 to TT-023 tests and the shared check) | **(a)**: one rule for all of Analytics, which is what "the same as Analytics today" means; nothing a non-admin reads either way. Choose (c) if hiding the page's existence from members matters (it does not today: the project is visible to them). |
| D2 | `PeopleOut.scope` (`"all"` or `"self"`) | (a) remove the field (it would always be `"all"`); (b) keep it, always `"all"` | **(a) remove** (YAGNI): drop it from `schemas.py` and `lib/types.ts`; the page does not read it. |
| D3 | Application auditors who are project **members** with role auditor | same as D1 | Follow D1 (403 under (a)). Application auditors who are not members: 404, as today. |

## In scope
- `services/people.py`: People reads (`people`, `items_for`) require `administer` through
  `permissions.authorize` (D1); the own-row branch and `Forbidden("you can see only your own numbers")`
  go; `people_metrics` off still answers 404 to admins. `analytics._context(admin=False)` loses its only
  caller, so the parameter goes.
- `schemas.PeopleOut.scope` and `lib/types.ts` (D2).
- `ProjectLayout.tsx`: the Analytics link only for `my_role === "admin"`.
- `AnalyticsPage.tsx`: no People tab for non-admins (the existing "Analytics is for project admins." text
  shows); People tab for admins while `people_metrics` is on. `PeopleTab.tsx`'s note "Only project admins
  and each person can see these numbers" becomes "Only project admins can see these numbers".
- MCP `get_people` docstring; tests: backend (TT-024's own-row test rewritten), MCP, Playwright.
- Docs in the build phase: CLAUDE.md Analytics/People paragraph, `docs/mcp-tools.md` (`get_people`, two
  rows), README if it mentions own-row access.

## Out of scope
- Changing 403 to 404 on the other analytics endpoints (D1 (c)).
- The People rules against rankings, sorting and colour scales (unchanged).
- Removing the `people_metrics` setting (it still turns People off for admins).
- Who may change the setting (admins, unchanged).

## Affected software items
| Item | Safety class | How it is affected |
|---|---|---|
| Backend (`services/people.py`, `services/analytics.py`, `schemas.py`, `mcp_server.py` docstring) | A | Access rule narrowed. |
| Frontend (`ProjectLayout.tsx`, `AnalyticsPage.tsx`, `PeopleTab.tsx`, `lib/types.ts`) | A | Link and tab hidden for non-admins. |
| Database | A | None (no migration). |

## Regulatory impact screen
| Question | Answer | Notes |
|---|---|---|
| Can this change affect patient safety or a clinical output? (ISO 14971) | no | Not a medical device. |
| Does it change how personal or health data is collected, stored, shared or deleted? (GDPR) | yes | Narrows who reads per-person figures: members no longer see their own; admins unchanged. Less disclosure. |
| Does it touch authentication, authorization, secrets, network exposure or logging? (ISO 27001) | yes | Authorization of People reads (RISK-TT-036-01). |
| Does it create, change or delete a GxP record or its audit trail? (ALCOA+) | no | |
| Does it add or update third-party software (SOUP)? (IEC 62304) | no | |
| Does it change user-facing behavior, labeling or instructions for use? | yes | Non-admins lose the Analytics link; docs updated. |

## Safety impact
None.
