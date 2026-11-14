---
title: "Scope: TT-015 Two quick filter changes lose the first one"
summary: "Change type: bug fix (released as fix:, patch). Ticket: TT-015. Status: draft for gate G1."
type: "spec"
status: "done"
tags: ["spec", "tt-015"]
aliases: ["TT-015"]
related: []
updated: 2026-11-03
---

# Scope: TT-015 Two quick filter changes lose the first one

_Change type: bug fix (released as `fix:`, patch). Ticket: TT-015. Status: draft for gate G1._

## Goal
Every change to a page's URL filters is kept, however quickly the next one follows, so the roadmap,
Analytics and Ideas always show what the filters say, and the roadmap e2e test stops failing at random.

## Problem report
- **Observed:** on the roadmap, clearing the Board filter and picking a Tag right after leaves `board=…` in
  the URL; the list shows nothing. The e2e test "zoom, board and window are kept in the URL" failed twice
  on PR #14 (2026-11-03) and flaked earlier on PR #10.
- **Expected:** the URL holds `tag=web` and no `board`; the list shows the one web task.
- **How to reproduce:** change two filters before the page re-renders (two `change` events in one tick).
- **Since when:** TT-010 (roadmap, v0.0.9). The same code is in Analytics (TT-009) and Ideas.
- **Cause:** the setter builds the next URL from `params` captured at the last render
  (`new URLSearchParams(params)`), so a second change made before the re-render starts from the stale
  copy and writes the old value back.

## Decisions
| # | Question | Decision |
|---|---|---|
| D1 | Fix only the roadmap? | Proposed: fix the three pages with this pattern (Roadmap, Analytics, Ideas) with one shared helper; the board is not affected (it replaces the whole filter set). To confirm at G1. |

## In scope
- One helper `useSetSearchParam()` in `lib/` that reads the current URL at call time.
- Roadmap, Analytics and Ideas use it.
- A regression test per page that changes two filters in the same tick.

## Out of scope
- The board's filters (not affected), any change to which filters exist, or to their URL names.

## Affected software items
| Item | Safety class | How it is affected |
|---|---|---|
| Frontend (`lib`, `features/roadmap`, `features/analytics`, `features/ideas`) | A | Setter of URL params. |
| Backend API, MCP server, Database | A | None. |

## Regulatory impact screen
| Question | Answer | Notes |
|---|---|---|
| Can this change affect patient safety or a clinical output? (ISO 14971) | no | |
| Does it change how personal or health data is collected, stored, shared or deleted? (GDPR) | no | |
| Does it touch authentication, authorization, secrets, network exposure or logging? (ISO 27001) | no | |
| Does it create, change or delete a GxP record or its audit trail? (ALCOA+) | no | |
| Does it add or update third-party software (SOUP)? (IEC 62304) | no | |
| Does it change user-facing behavior, labeling or instructions for use? | no | Filters behave as documented. |

## Safety impact
None. The defect could show a misleading (empty or wrong) list; it could not change data.
