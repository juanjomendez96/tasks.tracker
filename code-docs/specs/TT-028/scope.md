---
title: "Scope: TT-028 Roadmap Days scale"
summary: "Change type: improvement (released as fix:, patch). Ticket: TT-028. Status: draft for gate G1."
type: "spec"
status: "done"
tags: ["spec", "tt-028"]
aliases: ["TT-028"]
related: []
updated: 2026-11-03
---

# Scope: TT-028 Roadmap Days scale

_Change type: improvement (released as `fix:`, patch). Ticket: TT-028. Status: draft for gate G1._

## Goal
Milestones and bars a day apart can be read on the roadmap: a **Days** zoom next to Weeks, Months and
Quarters, where every day has its own column and label.

## Problem report
- **Observed (maintainer, 2026-11-03):** on the Clinical Suite roadmap, six milestones in five days draw
  their lines about 16 px apart even at Weeks, the closest zoom (16 px per day); they cannot be told apart.
- **Expected:** a zoom where each day is wide enough for a label and close milestones stand apart.

## Decisions
| # | Question | Decision |
|---|---|---|
| D1 | Scale of Days | Proposed: 40 px per day (2.5× Weeks). A 24-month window is then 29,240 px wide, under the browsers' 32,767 px canvas limit. To confirm at G1. |
| D2 | Header labels | Proposed: every day labelled with weekday and date (`Mo 2`); the 1st of a month reads `1 Nov` so the month is always in sight; Mondays are major gridlines. |
| D3 | Default zoom | Unchanged (Months). `zoom=day` in the URL, like the other zooms. |

## In scope
- The Days zoom: button, URL value `day`, scale, labels and gridlines.
- The timeline draws at device pixel ratio 1 whenever the canvas would otherwise exceed the browser's size
  limit (a wide Days window on a high-density screen), so it never goes blank.

## Out of scope
- Any backend or MCP change (`get_roadmap` has no zoom), hours within a day, remembering the zoom per project.

## Affected software items
| Item | Safety class | How it is affected |
|---|---|---|
| Frontend (`features/roadmap`, `lib/types.ts`) | A | New zoom level. |
| Backend API, MCP server, Database | A | None. |

## Regulatory impact screen
| Question | Answer | Notes |
|---|---|---|
| Can this change affect patient safety or a clinical output? (ISO 14971) | no | |
| Does it change how personal or health data is collected, stored, shared or deleted? (GDPR) | no | |
| Does it touch authentication, authorization, secrets, network exposure or logging? (ISO 27001) | no | |
| Does it create, change or delete a GxP record or its audit trail? (ALCOA+) | no | Dragging still makes the same one-field PATCH. |
| Does it add or update third-party software (SOUP)? (IEC 62304) | no | |
| Does it change user-facing behavior, labeling or instructions for use? | yes | One more zoom button; README roadmap line updated. |

## Safety impact
None.
