# Design: <KEY>

_Keep it as small as the change. Class A: a few lines. Class B/C: cover each software item and interface touched._

## Approach
<The simplest design that meets the requirements, in a short paragraph.>

## Decisions
| Decision | Rationale | Rejected alternatives (one line each) | ADR |
|---|---|---|---|
| <decision> | <why> | <option: why not> | <ADR-NNNN if architecturally significant, else blank> |

## Software items and interfaces
| Item | Change | Interface / contract | Requirements |
|---|---|---|---|
| <item> | <what changes> | <function, endpoint, schema> | REQ-<KEY>-NN |

## Architecture view
<Only if a picture explains more than the text. Inline Graphviz only (no image or .dot files): software items as
nodes with their safety class, interfaces as edges.>

```dot
digraph change {
  rankdir=LR;
  node [shape=box];
  a [label="<item>\nclass <A/B/C>"];
  b [label="<item>\nclass <A/B/C>"];
  a -> b [label="<interface>"];
}
```

## SOUP changes
<Third-party components added or updated, with version and why, or N/A.>
