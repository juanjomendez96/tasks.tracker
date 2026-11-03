---
name: graphviz-diagrams
description: Draws clean, consistent Graphviz diagrams inlined in markdown docs (```dot blocks), using a shared style template that it installs into the project (docs/diagram-style.md) and reuses for every diagram. Use this whenever the user wants to add, draw, improve, restyle, or fix a diagram, flowchart, architecture diagram, state machine, data model, dependency graph, or "picture" in a README, ADR, design doc or any markdown documentation, mentions Graphviz or dot, or asks to set up diagram styling for a project's docs, even if they don't mention Graphviz.
---

# Graphviz diagrams

The user documents projects in markdown and keeps every diagram as an inline Graphviz block (```` ```dot ````)
next to the text it explains. Default Graphviz output looks dated (serif font, black boxes, tangled edges), and
diagrams drawn one at a time drift apart in style. Your job is to make every diagram look like part of one clean,
consistent set by building it from the project's style template, and to keep it inline.

## Hard rules
- **Inline only.** A diagram is a fenced ```` ```dot ```` block inside the markdown file. Never create `.dot`,
  `.svg`, `.png` or other image files in the project, never add image links for diagrams, and never switch to
  Mermaid, PlantUML or ASCII art. Inline blocks are versioned and reviewed with their text and cannot go stale.
- **The project's style file wins.** If the project already has one, use its palette and header exactly, even when
  they differ from this skill's defaults; the user may have customised them for their brand. Never edit or
  overwrite it unless the user asks.

## Workflow

### 1. Find or install the style template
- Look for the project's style file: `docs/diagram-style.md`, or a path that `CLAUDE.md` or the docs README names.
- If there is none, install it: Read `assets/diagram-style.md` (next to this file) and Write its content unchanged
  to `docs/diagram-style.md`. Use Read and Write rather than a shell `cp`, which sandboxed sessions often deny for
  paths outside the project. Do not skip this step: without the file, the next diagram cannot match this one.
  Tell the user it is there and that changing its palette restyles future diagrams. If the project keeps docs
  somewhere else (for example `documentation/`), put it there instead.
- Read the style file before drawing: the base header, the palette, the node roles and the rules.

### 2. Decide whether a diagram helps
Draw one when there are more than about three things with relationships, a flow with branches, a lifecycle, or
boundaries that prose describes poorly. For a two-step process or a plain list, write prose and say why you did
not draw. When restyling an existing diagram, keep every node and edge it had; change the look, not the meaning,
unless the user asks.

### 3. Pick the pattern
Read `references/patterns.md` and copy the closest recipe: flow, architecture, state machine, data model, numbered
interaction, or dependency graph. Keep its structure and replace the content.

### 4. Write the block
- Start with the style file's base header (the `graph`, `node` and `edge` default lines) verbatim, then set
  `rankdir` (`LR` for flows and lifecycles, `TB` for layers).
- Use the node roles from the style file: cylinders for datastores, dashed for external systems, a diamond for
  decisions, clusters for real boundaries.
- Use only palette colours. At most one accent (the thing the surrounding text is about); success, warning and
  danger colours only where they carry meaning.
- Short labels: nouns on nodes, verbs on edges, and only label an edge when it adds something.
- At most about 15 nodes. If it is bigger, draw an overview and one detail diagram per area.
- Give the graph a meaningful id (`digraph checkout_flow`), and put one sentence of text before the block saying
  what it shows.

### 5. Check it
Run the bundled checker on every file you touched:

`python3 <this skill's directory>/scripts/check_dot.py --style docs/diagram-style.md <file.md> ...`

Pass the project's style file (from step 1), not this skill's asset, so the palette check uses the project's colours.

It renders each block with Graphviz (if installed), fails blocks not built from the base header and image links,
and warns about colours outside the palette. Fix every error and warning. To look at the layout, render to a
temporary directory outside the project (`dot -Tpng -o /tmp/x.png`) and read the image; never write renders
into the project. If the layout is tangled, use the "Fixing a layout" table in
`references/patterns.md`.

### 6. Report
Say which file(s) got which diagram, whether you installed the style file, and the checker result. Do not paste
the whole diagram back into the reply; it is in the file.
