---
title: "Scope: TT-082"
summary: "Keep the phone roadmap's current month label visible beside the rail at month-end."
type: "spec"
status: "approved"
tags: ["spec", "tt-082"]
aliases: ["TT-082"]
related: ["[[specs/TT-073/scope]]", "[[specs/TT-079/scope]]"]
updated: 2026-12-30
---

# Scope for TT-082

_Change type: Bug fix. Ticket: TT-082._

## Goal

Keep the current period label fully visible beside the task rail on the phone roadmap as the timeline is scrolled through a period boundary. This restores REQ-TT-073-17.

## Problem report

At the end of December, the month label in the phone roadmap becomes hidden behind the fixed task rail. The existing browser test expected the label to start at or beyond x=140 but measured x=114.64. The issue reproduces at the end of a labelled period because the label's sticky containing block ends with that period. Expected behavior is that the current label remains whole beside the rail until the next period label enters, with no overlapping adjacent labels. Reproduce in e2e/tests/phone/roadmap-range.spec.ts.

## In scope

- Restore existing REQ-TT-073-17 behavior at period boundaries in the roadmap header.
- Add deterministic phone coverage around both sides of a month boundary while retaining the existing regression assertion.
- Capture screenshot evidence and document the fix.

## Out of scope

- Changing roadmap period calculations, task dates, zoom levels, or desktop layout beyond what is necessary to restore the shared header behavior.
- Changing or weakening the existing TT-073 acceptance criteria.
- General roadmap label redesign.

## Affected software items

| Item | Safety class | How it is affected |
|---|---|---|
| Frontend | A | Corrects the roadmap header's sticky month label on phone view. |

## Regulatory impact screen

| Question | Answer | Notes |
|---|---|---|
| Can this change affect patient safety or a clinical output? | No | The roadmap is not a clinical output. |
| Does it change how personal or health data is collected, stored, shared or deleted? | No | No data flow changes. |
| Does it touch authentication, authorization, secrets, network exposure or logging? | No | No security behavior changes. |
| Does it create, change or delete a GxP record or its audit trail? | No | No GxP records are used. |
| Does it add or update third-party software (SOUP)? | No | No dependencies are needed. |
| Does it change user-facing behavior, labeling or instructions for use? | Yes | Restores an existing roadmap label behavior. |

## Safety impact

The defect can obscure a date label in a planning view. Tasks and their dates remain available in the roadmap and task data. There is no patient safety impact.
