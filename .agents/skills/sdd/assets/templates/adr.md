# ADR-<NNNN>: <decision in a few words>

- **Status:** Proposed
- **Date:** <YYYY-MM-DD>
- **Change:** <KEY>
- **Requirements:** REQ-<KEY>-NN
- **Risks:** RISK-<KEY>-NN
- **Software items:** <items from docs/samd/config.md, with safety class>
- **Supersedes:** <ADR-NNNN or N/A>

_Save as `docs/adr/<NNNN>-<slug>.md`. Once Accepted, never edit this file except to set the status to
`Superseded by ADR-NNNN` or `Deprecated`; record a changed decision in a new ADR._

## Context
<The forces at play: the requirement or risk that needs a decision, constraints, what is true today.>

## Decision
<What we will do, in active voice: "We will ...".>

## Alternatives considered
- <Option>: <why not, in one line>

## Consequences
<What becomes easier or harder. Effects on safety, security, privacy, data integrity, SOUP and verification.>

## Architecture view
<Only if a picture explains more than the text. Inline Graphviz only; never a separate file.>

```dot
digraph decision {
  rankdir=LR;
  node [shape=box];
  ui    [label="<item>\nclass <A/B/C>"];
  engine [label="<item>\nclass <A/B/C>"];
  ui -> engine [label="<interface>"];
}
```
