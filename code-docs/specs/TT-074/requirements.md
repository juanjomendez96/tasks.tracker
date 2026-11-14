---
title: "Requirements: TT-074"
summary: "Requirements of TT-074: Frontmatter on every doc; Related targets exist; A module page per service and per feature folder and 11 more."
type: "spec"
status: "done"
tags: ["spec", "tt-074"]
aliases: ["TT-074"]
related: []
updated: 2026-11-13
---

# Requirements: TT-074

### REQ-TT-074-01: Frontmatter on every doc
- **Statement:** The system shall carry YAML frontmatter with `title`, `summary`, `type`, `tags`, `aliases`, `related` and `updated` on every Markdown file under `code-docs/`, plus `source` on feature and module pages and `status` on ADRs and specs, and none on the root README, CLAUDE.md, AGENTS.md, CHANGELOG.md or `.agents/skills`.
- **Acceptance:** a stdlib test parses every file and lists the missing keys.

### REQ-TT-074-02: Related targets exist
- **Statement:** The system shall make every `[[wikilink]]` in a `related` list resolve to one file under `code-docs/` by file name, and shall use wikilinks nowhere else.
- **Acceptance:** a stdlib test resolves each target and rejects wikilinks in bodies.

### REQ-TT-074-03: A module page per service and per feature folder
- **Statement:** The system shall have a page under `code-docs/modules/` for each module of `backend/app/services` and each folder of `frontend/src/features`.
- **Acceptance:** a test lists both directories and fails on a missing page or a page for nothing.

### REQ-TT-074-04: The REST reference matches the code
- **Statement:** The system shall keep `code-docs/api/rest.md` equal to the output of the generator script run on `app.openapi()`.
- **Acceptance:** a backend test regenerates the text and compares.

### REQ-TT-074-05: No broken links
- **Statement:** The system shall have no relative Markdown link to a missing file in the README or under `code-docs/`.
- **Acceptance:** a stdlib test checks every link target.

### REQ-TT-074-06: The move
- **Statement:** The system shall hold the former `docs/` at `code-docs/` and the former `specs/` at `code-docs/specs/`, moved with `git mv`, and no tracked file outside `CHANGELOG.md` and the frozen spec and ADR bodies shall refer to the old paths.
- **Acceptance:** a test greps tracked files for the old prefixes; `git log --follow` follows a moved file.

### REQ-TT-074-07: Docs-only pushes
- **Statement:** The system shall treat a change touching only Markdown, `code-docs/` or the README as docs-only, in `scripts/changes.py`, `scripts/pre_push.py` and `ci.yml`.
- **Acceptance:** `tests/test_changes.py` and `tests/test_pre_push.py` with `code-docs/` paths, an image included.

### REQ-TT-074-08: Traceability keeps working
- **Statement:** The system shall let `trace_check.py --key` and `--write-matrix` read specs and ADRs from `code-docs/` and write the matrix to `code-docs/samd/traceability.md`.
- **Acceptance:** a test runs the script on the repository.

### REQ-TT-074-09: README is a landing page
- **Statement:** The system shall have a README of at most 200 lines with the logo, tagline, static shields.io badges only, a light and dark hero, feature highlights, quick start, Connect Claude Code, stack, links into `code-docs/`, contributing and license, and no frontmatter and no tracking service.
- **Acceptance:** a test checks length, sections, badge hosts and the first line.

### REQ-TT-074-10: License
- **Statement:** The system shall ship an MIT `LICENSE` reading "Copyright (c) 2026 Juanjo Méndez" and containing no e-mail address.
- **Acceptance:** a test reads the file; the license badge links to it.

### REQ-TT-074-11: Screenshots from a demo project
- **Statement:** The system shall regenerate the images in `code-docs/assets/` with `make screenshots` from a demo project it seeds and deletes, each PNG at most 300 KB and all together at most 5 MB, and every image the docs reference shall exist.
- **Acceptance:** a test checks sizes and references; the script never opens a real project.

### REQ-TT-074-12: Feature guides
- **Statement:** The system shall have one guide per feature area under `code-docs/features/`, each saying what it does and how it works (services, API, MCP tools, permissions, tests) with links to the source.
- **Acceptance:** a test checks the list of guides and the headings "What it does" and "How it works".

### REQ-TT-074-13: Diagrams
- **Statement:** The system shall draw the architecture, the data model and the request and event flow as Graphviz diagrams in the style of `code-docs/diagram-style.md`.
- **Acceptance:** a test checks the three `dot` blocks exist and parse (the `dot` binary when present).

### REQ-TT-074-14: Obsidian vault
- **Statement:** The system shall git-ignore `code-docs/.obsidian/` and have `code-docs/README.md` as the index linking every doc.
- **Acceptance:** a test checks `.gitignore` and that the index links each file.
