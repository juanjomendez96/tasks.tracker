# Scope: <KEY> <title>

_Change type: <feature | bug fix>. Ticket: <KEY>._

## Goal
<One or two sentences: the user need or problem and why it matters.>

## Problem report
<Bug fixes only: observed behavior, expected behavior, how to reproduce, since when. Features: N/A.>

## In scope
- <Concrete capability or fix>

## Out of scope
- <What will NOT be done in this change, including tempting extras (YAGNI). Follow-ups go here with a note.>

## Affected software items
| Item | Safety class | How it is affected |
|---|---|---|
| <item from config.md> | <A/B/C> | <new code, changed behavior, interface change> |

## Regulatory impact screen
| Question | Answer | Notes |
|---|---|---|
| Can this change affect patient safety or a clinical output? (ISO 14971) | <yes/no> | |
| Does it change how personal or health data is collected, stored, shared or deleted? (GDPR) | <yes/no> | |
| Does it touch authentication, authorization, secrets, network exposure or logging? (ISO 27001) | <yes/no> | |
| Does it create, change or delete a GxP record or its audit trail? (ALCOA+) | <yes/no> | |
| Does it add or update third-party software (SOUP)? (IEC 62304) | <yes/no> | |
| Does it change user-facing behavior, labeling or instructions for use? | <yes/no> | |

## Safety impact
<Bug fixes: could the defect have caused harm? Features: summary of the screen above. Every "yes" is analyzed in risk.md.>
