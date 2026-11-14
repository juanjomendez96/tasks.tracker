---
title: "Scope: TT-074"
summary: "the README becomes a short landing page, and docs/ plus specs/ become one Obsidian vault, code-docs/, that documents what the code does and how, with YAML frontmatter on every file. Approved scope: the task description of."
type: "spec"
status: "done"
tags: ["spec", "tt-074"]
aliases: ["TT-074"]
related: []
updated: 2026-11-13
---

# Scope: TT-074

Goal: the README becomes a short landing page, and `docs/` plus `specs/` become one Obsidian vault, `code-docs/`, that documents what the code does and how, with YAML frontmatter on every file. Approved scope: the task description of TT-074 (decisions D1 to D10).

- In scope:
  - README rewrite (logo, tagline, static badges, light/dark hero, 6 to 8 highlights, quick start, Connect Claude Code, stack, links into `code-docs/`, contributing, license), no frontmatter.
  - `git mv docs code-docs` and `git mv specs code-docs/specs`; every reference updated (CLAUDE.md, AGENTS.md, README, SDLC guide, `scripts/`, `ci.yml`, tests, `.gitignore`, the SDD skill through the decision in design.md).
  - Feature guides, module pages (one per backend service, one per frontend feature folder), `api/rest.md` generated from `app.openapi()`, `code-docs/README.md` index, Graphviz diagrams in `diagram-style.md`.
  - Frontmatter on every Markdown file under `code-docs/`, and its drift tests.
  - MIT `LICENSE`; `make screenshots` and the screenshots in `code-docs/assets/`.
- Out of scope: any production behaviour change; editing `CHANGELOG.md` or versions; docs for components below feature-folder level; a docs site generator; rewriting ADR or spec bodies (frontmatter only); tracking badges; MCP tools for docs.
- Software items: documentation, `scripts/changes.py`, `scripts/pre_push.py` (tests only), CI workflow, e2e screenshot script. Class A. No regulatory impact.
- Gate G1: approved by the maintainer on 2026-11-13 (decisions D1 to D10).
