---
title: "Scope: TT-068 Home: move My numbers, Ideas and Claude, and Recent activity into cards below My tasks"
summary: "Change type: UI change, released as fix: (patch) per the maintainer's standing rule. Ticket: TT-068, a follow-up to TT-066. Status: G1 approved by the main session on the maintainer's behalf (delegation, 2026-11-07); see log.md."
type: "spec"
status: "done"
tags: ["spec", "tt-068"]
aliases: ["TT-068"]
related: []
updated: 2026-11-07
---

# Scope: TT-068 Home: move My numbers, Ideas and Claude, and Recent activity into cards below My tasks

_Change type: UI change, released as `fix:` (patch) per the maintainer's standing rule. Ticket: TT-068, a
follow-up to TT-066. Status: G1 approved by the main session on the maintainer's behalf (delegation,
2026-11-07); see log.md._

## Problem
The maintainer: "I like the new look of the home page, but add the My numbers, ideas and claude, and recent
activity to new cards below My tasks". In TT-066 they sit in the narrow side column, one under the other.
And a weekly chart with every week at 0 leaves empty space (seen on a phone).

A second request, added to the same ticket by the main session: "when there are a lot of tasks assigned,
the list is too long, make it collapsable so I can have a clean view".

## Goal
My tasks, then three cards in its style under it (My numbers, Ideas and Claude, Recent activity); the side
column keeps only My projects. My tasks' groups fold, so a long list can be read as headings with counts.
Nothing else changes.

## Decisions (by the building agent, approved with the scope)
| # | Question | Decision |
|---|---|---|
| D1 | Card style | `Block` becomes the My tasks card: bordered `surface` card (`rounded-card border border-line bg-surface`), a header with a rule under it and the same `text-lg` heading, the body padded. My projects uses the same `Block`, so every block on Home looks alike (one component, no variant). |
| D2 | Wide arrangement | A 2-column grid under My tasks: My numbers and Ideas and Claude side by side, Recent activity across both columns under them. A row of three would leave each card 200-320px at the main column's usual width (the side column takes 360px), cutting session rows and activity sentences; Recent activity's sentences read best wide. The grid follows the main column's own width (a container query, 2 columns from 40rem) and only from 1100px, so it never squeezes two cards into a narrow column. |
| D3 | Side column | Only My projects, at most 360px (`22.5rem`) and never wider than the main column (`minmax(0,1fr)` against `minmax(0,22.5rem)`), unchanged. |
| D4 | Narrow screens | Below 1100px one column: header, strip, My tasks, My numbers, Ideas and Claude, Recent activity, My projects. Phones per TT-052, no sideways scroll. |
| D5 | Zero weeks | When every week of My numbers is 0, the chart is one line, "Nothing finished in the last 5 weeks" (the count is the number of weeks the API sends), on every screen, not only phones: the same empty chart is empty space everywhere. The lead time and ideas figures stay. |
| D6 | Group headings | Each group heading is one button (chevron, title, `· n` count of the group's shown tasks), `aria-expanded` and `aria-controls` naming the group's list, which stays in the page with `hidden` when folded; at least 44px tall on a phone. The count shows open or folded, so a folded heading reads "E2E reviewed › Board · 12". |
| D7 | Collapse all / Expand all | Two small buttons in the My tasks toolbar; they fold or open every group shown now and are stored like a click on each. |
| D8 | Long groups | A group with more than 5 shown tasks shows the first 5 and a "Show N more" row; it then says "Show fewer". Not stored (like Recent activity's Show more). |
| D9 | Defaults by due date | With more than 15 tasks shown, Later and No due date start folded; Overdue, Today and This week start open. A person's own choice for a group always wins over the default. "Stay open" is read as the default: Collapse all still folds Overdue and Today, as asked. |
| D10 | Remembered | Folded and opened groups are a per-person view preference in guarded `localStorage`, `tt.home.groups.<username>` (`{groupKey: folded}`; keys `board:<id>` and `due:<bucket>`), like TT-013's columns; never on the server or in the URL. Bad or missing storage means the defaults. |
| D11 | Strip tiles | While an `attention=` tile is on, every group shown is open (they only hold that tile's tasks), without changing what is stored; turning the tile off brings the stored folds back. |
| D12 | Card height | No maximum height. With folding, Collapse all and 5 rows per group the list is short when wanted, and a scroll box inside a scrolling page (sticky headings in both) is harder to use with a mouse wheel and on phones. Recorded at G1. |

## In scope
`features/home/Home.tsx`, `Block.tsx`, `MyNumbers.tsx`, `MyTasks.tsx`, a new `features/home/groups.ts`;
e2e Home tests (desktop and phone); evidence `home-cards`, `home-cards-dark`, `phone-home-cards`,
`home-tasks-collapsed`; the Home bullet in CLAUDE.md.

## Out of scope
Any API change; new content in the cards; storing the arrangement or folds on the server; a scroll box for My tasks (D12).

## Affected software items
| Item | Safety class | How it is affected |
|---|---|---|
| Frontend (`features/home/*`) | A | Layout and markup only. |

## Regulatory impact screen
| Question | Answer | Notes |
|---|---|---|
| Can this change affect patient safety or a clinical output? (ISO 14971) | no | Not a medical device. |
| Does it change how personal or health data is collected, stored, shared or deleted? (GDPR) | no | |
| Does it touch authentication, authorization, secrets, network exposure or logging? (ISO 27001) | no | Same API, same access. |
| Does it create, change or delete a GxP record or its audit trail? (ALCOA+) | no | |
| Does it add or update third-party software (SOUP)? (IEC 62304) | no | Tailwind's built-in container queries; no new package. |
| Does it change user-facing behavior, labeling or instructions for use? | yes | Home layout; CLAUDE.md updated. |

## Safety impact
None (class A).
