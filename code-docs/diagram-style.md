---
title: "Diagram style"
summary: "The shared style for every Graphviz diagram in these docs: palette, base header, node roles and rules, so all diagrams look like one family."
type: "guide"
tags: ["diagrams", "graphviz", "style"]
aliases: ["diagram-style"]
related: ["[[architecture]]"]
updated: 2026-11-14
---

# Diagram style

Every diagram in this project's documentation is an inline Graphviz block (```` ```dot ````) inside the markdown it
explains. Nothing is exported: no `.dot`, `.svg` or `.png` files are committed, so a diagram is versioned, diffed and
reviewed with its text and can never drift out of date.

This file is the shared style. Start every new diagram from the base header below and use only the palette colours,
so all diagrams in the project look like one family. Change the palette here (for example to your brand colours) and
keep the header in sync; diagrams copy the values, so update existing ones when the palette changes.

## Palette

Light fills with dark text, mid-grey lines and a transparent background, so diagrams read on both light and dark
markdown viewers.

| Role | Hex | Use |
|---|---|---|
| Ink | `#1F2937` | node text |
| Muted ink | `#475569` | edge labels, secondary text |
| Line | `#64748B` | edges |
| Border | `#94A3B8` | node outlines |
| Surface | `#F5F7FA` | default node fill |
| Cluster | `#EEF2F7` | cluster (boundary) fill |
| Accent | `#4F46E5` | outline of the one thing the diagram is about |
| Accent soft | `#E0E7FF` | fill of the accented node |
| Success | `#DCFCE7` / `#16A34A` | fill / outline for done, healthy, accepted |
| Warning | `#FEF3C7` / `#D97706` | fill / outline for pending, degraded, retry |
| Danger | `#FEE2E2` / `#DC2626` | fill / outline for failed, rejected, error paths |

Colour carries meaning, so use at most one accent per diagram and keep everything else neutral.

## Base header

Copy these three lines to the top of every diagram, then pick `rankdir`: `LR` for flows and pipelines, `TB` for
layers and hierarchies.

```dot
digraph base {
  graph [fontname="Helvetica,Arial,sans-serif" fontsize=12 bgcolor="transparent" pad=0.3 nodesep=0.5 ranksep=0.6 rankdir=LR];
  node  [fontname="Helvetica,Arial,sans-serif" fontsize=11 shape=box style="rounded,filled" fillcolor="#F5F7FA" color="#94A3B8" fontcolor="#1F2937" penwidth=1.2 margin="0.2,0.1"];
  edge  [fontname="Helvetica,Arial,sans-serif" fontsize=10 color="#64748B" fontcolor="#475569" arrowsize=0.7 penwidth=1.1];

  a [label="Start"];
  b [label="Finish"];
  a -> b [label="step"];
}
```

## Node roles

| Role | Attributes |
|---|---|
| Service, component, step | defaults (rounded box) |
| Datastore, queue | `shape=cylinder` |
| Person, actor | `shape=plain` with a short label, or `shape=oval` |
| External system | `style="rounded,dashed"` `fillcolor="#FFFFFF"` |
| Decision | `shape=diamond` `style=filled` |
| Focus (one per diagram) | `color="#4F46E5" fillcolor="#E0E7FF" penwidth=1.6` |
| Start / end state | `shape=circle` `width=0.15` `label=""` `style=filled` `fillcolor="#1F2937"` (end: `shape=doublecircle`) |

Boundaries (a deployment, a team, a trust zone) are clusters:

```dot
digraph roles {
  graph [fontname="Helvetica,Arial,sans-serif" fontsize=12 bgcolor="transparent" pad=0.3 nodesep=0.5 ranksep=0.6 rankdir=LR];
  node  [fontname="Helvetica,Arial,sans-serif" fontsize=11 shape=box style="rounded,filled" fillcolor="#F5F7FA" color="#94A3B8" fontcolor="#1F2937" penwidth=1.2 margin="0.2,0.1"];
  edge  [fontname="Helvetica,Arial,sans-serif" fontsize=10 color="#64748B" fontcolor="#475569" arrowsize=0.7 penwidth=1.1];

  user [label="Customer" shape=oval];

  subgraph cluster_app {
    label="Our platform"; labeljust=l; fontcolor="#475569";
    style="rounded,filled"; fillcolor="#EEF2F7"; color="#CBD5E1";
    api   [label="API" color="#4F46E5" fillcolor="#E0E7FF" penwidth=1.6];
    check [label="Valid?" shape=diamond style=filled];
    db    [label="Postgres" shape=cylinder];
  }

  psp [label="Payment provider" style="rounded,dashed" fillcolor="#FFFFFF"];

  user -> api;
  api -> check;
  check -> db  [label="yes"];
  check -> psp [label="charge"];
}
```

## Rules

- One idea per diagram, at most about 15 nodes. Split a bigger picture into an overview and detail diagrams.
- Labels are short nouns (nodes) or verbs (edges). Put explanations in the surrounding text, not in the diagram.
- Label an edge only when the label adds meaning; most edges need none.
- Use clusters for real boundaries only, never just for decoration.
- Keep the main flow straight: same-level nodes share a rank (`{rank=same; a; b}`), and secondary edges can use
  `constraint=false` so they do not bend the layout.
- Error and fallback paths use `style=dashed` and the danger colour for their target.
- Never commit rendered images. To preview, render to a temporary folder: `dot -Tsvg -o /tmp/preview.svg`.
