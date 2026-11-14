---
title: "Scope: TT-054 Phone navigation: a top bar instead of the sidebar's icon rail"
summary: "Change type: layout (phone only), released as fix: (patch). Ticket: TT-054 (from idea #468). Status: G1 approved by the main session on the maintainer's behalf (delegation, 2026-11-07); see log.md."
type: "spec"
status: "done"
tags: ["spec", "tt-054"]
aliases: ["TT-054"]
related: []
updated: 2026-11-07
---

# Scope: TT-054 Phone navigation: a top bar instead of the sidebar's icon rail

_Change type: layout (phone only), released as `fix:` (patch). Ticket: TT-054 (from idea #468). Status: G1
approved by the main session on the maintainer's behalf (delegation, 2026-11-07); see log.md._

## Problem report
- **Observed:** on a phone (< 768px, TT-052) the collapsed sidebar rail takes 56px of a ~390px screen on every
  page, so the board lane and the dialogs lose about 15% of the width.
- **Expected:** below 768px no rail; a slim top bar (menu, Jump to…, account) and pages at full width.

## Goal
On a phone every page uses the whole width; navigation, search and the account menu are one tap away from a
top bar. Desktop stays exactly as it is.

## In scope
- Below 768px: a top bar with a menu button (opens the sidebar over the page, closes after navigating), the
  "Jump to…" search and the account menu; no rail; 44px targets; safe-area insets on the opened sidebar.
- Phone tests in `e2e/tests/phone/` (the old desktop-project phone check in `sidebar.spec.ts` moves there).
- Docs: CLAUDE.md (sidebar and phone bullets), README if it describes the rail.

## Out of scope
A bottom tab bar, swipe-to-open gestures, a project switcher in the top bar, page titles in the top bar,
hiding the top bar on scroll, changes to the desktop sidebar or its peek.

## Affected software items
| Item | Safety class | How it is affected |
|---|---|---|
| Frontend (`Sidebar.tsx`, `UserMenu.tsx`, `App.tsx` workspace frame) | A | Phone top bar; desktop unchanged. |
| e2e (`tests/phone/`, `sidebar.spec.ts`) | A | New phone test; the old phone check moves. |

## Regulatory impact screen
| Question | Answer | Notes |
|---|---|---|
| Can this change affect patient safety or a clinical output? (ISO 14971) | no | Not a medical device. |
| Does it change how personal or health data is collected, stored, shared or deleted? (GDPR) | no | Layout only. |
| Does it touch authentication, authorization, secrets, network exposure or logging? (ISO 27001) | no | The account menu moves on phones; its items are the same. |
| Does it create, change or delete a GxP record or its audit trail? (ALCOA+) | no | |
| Does it add or update third-party software (SOUP)? (IEC 62304) | no | |
| Does it change user-facing behavior, labeling or instructions for use? | yes | Phone navigation; CLAUDE.md updated. |

## Safety impact
None (class A).
