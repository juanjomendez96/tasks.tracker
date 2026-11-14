---
title: "Scope: TT-066 Home: redesign the layout so it reads cleanly"
summary: "Change type: UI change, released as fix: (patch) per the maintainer's standing rule. Ticket: TT-066. Built on the same branch as TT-065 (the main session asked for it: both rework the same Home files). Status: G1 approved by the."
type: "spec"
status: "done"
tags: ["spec", "tt-066"]
aliases: ["TT-066"]
related: []
updated: 2026-11-07
---

# Scope: TT-066 Home: redesign the layout so it reads cleanly

_Change type: UI change, released as `fix:` (patch) per the maintainer's standing rule. Ticket: TT-066.
Built on the same branch as TT-065 (the main session asked for it: both rework the same Home files).
Status: G1 approved by the main session on the maintainer's behalf (delegation, 2026-11-07); see log.md._

## Problem
The maintainer: "Improve the UI of the home page, at the moment it's pretty messy with the filters in the
middle and the cards with lists and the right sidebar being bigger than the center card." The full filter
bar sat inside To do, tasks were half-width board cards, the side column outweighed the main one, and every
block had the same weight.

## Goal
A calm Home that reads top to bottom: what needs me now, then my tasks, then my projects, numbers, ideas
and activity, with the app's own tokens and components (no new visual language).

## Decisions (by the building agent, approved with the scope)
| # | Question | Decision |
|---|---|---|
| D1 | Header | "Good morning/afternoon/evening, <username>" (the browser's hour) and today's date; on the right "New personal task" (a small dialog with a title) and "New idea" (`NewIdeaDialog`, then the idea opens on All ideas). The `h1` is the greeting. |
| D2 | Strip | "Needs attention": 5 tiles from TT-064's highlights (Overdue, Due today, Due this week, In progress, Blocked; "Blocking" stays in the API and MCP but gets no tile, as the ticket lists five). A tile is a toggle button (`aria-pressed`) that narrows My tasks to its tasks, kept as `attention=<kind>` in the URL (TT-057); zero tiles are dimmed; Overdue and Blocked use `prio-urgent` (tint and icon) when not zero; text stays `ink`. |
| D3 | My tasks | One bordered surface, the only one on the page: heading with the shown count, a segmented By project / By due date, the Show select, and one `Filters` button (`FilterBar compact`): on a desktop a popover (closes on Escape or a click outside), on a phone the existing sheet; the button says `Filters · n` with n active filters. |
| D4 | Rows | Dense rows: priority dot, key, title, Blocked, project › board chip (only when grouped by due date: grouped by project, the group heading already says it), due date (red when overdue), assignee initials, and the column picker (refused columns marked) on the right; the row opens `?task=`. Groups: small sticky headings, "Project › Board" or Overdue / Today / This week / Later / No due date. Empty: "You're all caught up." (or "No task matches." with a filter on). |
| D5 | Side column | Not boxed: blocks separated by rules, at most 360px (`22.5rem`), from 1100px up; order My projects, My numbers, Ideas and Claude, Recent activity (supersedes TT-065 D25's order). Project rows: dot, name, role, "N open · M mine", admins' numbers on the same line, an "N changes" pill (or "Not opened yet"). Recent activity: changes and mentions on one timeline with initials, 5 shown, "Show n more"; Recently opened below. |
| D6 | Narrow screens | Below 1100px one column in the order header, strip, My tasks, side blocks; on a phone the strip scrolls inside itself, and the page never sideways (TT-052). |

## In scope
`features/home/*` (Home, Attention, MyTasks replacing ToDo, ProjectCards, RecentActivity, Block),
`FilterBar` (`compact`), e2e Home tests, evidence `home-redesign`, `home-redesign-dark`, `phone-home-redesign`.

## Out of scope
Any API change; a "Blocking" tile; saving the strip or grouping per person; drag and drop on Home.

## Affected software items
| Item | Safety class | How it is affected |
|---|---|---|
| Frontend (`features/home/*`, `features/board/FilterBar.tsx`) | A | Layout and markup only. |

## Regulatory impact screen
| Question | Answer | Notes |
|---|---|---|
| Can this change affect patient safety or a clinical output? (ISO 14971) | no | Not a medical device. |
| Does it change how personal or health data is collected, stored, shared or deleted? (GDPR) | no | |
| Does it touch authentication, authorization, secrets, network exposure or logging? (ISO 27001) | no | Same API, same access. |
| Does it create, change or delete a GxP record or its audit trail? (ALCOA+) | no | |
| Does it add or update third-party software (SOUP)? (IEC 62304) | no | The popover is plain React, no new package. |
| Does it change user-facing behavior, labeling or instructions for use? | yes | New Home layout; README and CLAUDE.md updated. |

## Safety impact
None (class A).
