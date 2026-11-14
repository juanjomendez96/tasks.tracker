---
title: "Design: TT-074"
summary: "Design of TT-074."
type: "spec"
status: "done"
tags: ["spec", "tt-074"]
aliases: ["TT-074"]
related: []
updated: 2026-11-13
---

# Design: TT-074

## Layout
```
code-docs/  README.md (index, vault home)  architecture.md  data-model.md  mcp-tools.md  diagram-style.md
  features/ modules/ api/rest.md adr/ samd/ specs/ assets/
```
`git mv docs code-docs`, `git mv specs code-docs/specs`, the four PNGs of `docs/images/` to `code-docs/assets/`. Changed for the move: tests that read doc paths (`test_docs_*`, `test_changes`, `test_pre_push`, `test_no_shared_token` exemptions, `backend/tests/test_accounts.py` reading `specs/TT-007`), `scripts/changes.py` (`DOCS_DIRS`; `pre_push.py` uses it), CLAUDE.md, AGENTS.md, README, the SDLC guide, `specs/README.md`, `.gitignore`, comments in e2e. `ci.yml` has no path rules of its own (it uses `changes.py`); rechecked when building. `publish_evidence.py` reads e2e spec names, not spec folders: unchanged.

## Frontmatter
Keys per REQ-01. `related` holds `"[[stem]]"` with the file stem, unique under `code-docs/` (ADRs and specs are numbered or keyed; module pages `svc-<name>` and `ui-<folder>`). `aliases` carry task keys (`TT-056`). Existing ADR and spec files get a block prepended; bodies are untouched. Tests: stdlib `tests/test_code_docs.py` (REQ-01, 02, 03, 05, 09, 10, 11, 13, 14) and `backend/tests/test_rest_docs.py` (REQ-04, needs `app.openapi()`).

## REST reference
`scripts/gen_rest_docs.py` (run in the api container by `make docs-rest`) writes `code-docs/api/rest.md`: operations grouped by tag with method, path, summary, parameters, body schema and responses. The test imports the same function.

## Screenshots
`make screenshots` runs a Playwright script (own config, not part of the e2e suite, so no pre-push cost) on the current stack. It seeds a demo project with invented names, signs in as the run account, shoots 1440x900 light and dark (390x844 for the phone), and deletes the project. PNGs are optimised if `oxipng` or `pngquant` is present, else kept small by cropping and a lower scale.

## Pages
Feature guides (20): projects-and-boards, column-rules, tasks, subtasks-and-links, comments-and-mentions, images-and-drafts, assignee-and-personal-projects, views-and-filters, ideas, home, search, roadmap, analytics, canvas, claude-sessions, users-and-roles, customisation, phones, connect-claude-code, running-the-stack. Module pages: one per `services/*.py` (43) and per `frontend/src/features/*` (12). Each guide: "What it does", "How it works", "Source and tests".

## D-SDD: the SDD skill
`trace_check.py` hard-codes `specs/`, `docs/adr` and `docs/samd/traceability.md`. Smallest change: one option `--docs-dir DIR` (environment fallback `SDD_DOCS_DIR`): specs are `DIR/specs`, ADRs `DIR/adr`, the matrix `DIR/samd/traceability.md`, and `DIR` joins `SKIP_DIRS`. Default unchanged, so other projects are unaffected. It must go upstream first (a local edit is overwritten by `make skills-sync`), with SKILL.md and phases.md saying "the docs dir". Here a `make trace` target passes `--docs-dir code-docs`. Rejected: a project config file (more surface), a symlink `specs` to `code-docs/specs` (defeats the move, fragile on Windows).

## Tasks
1. Drift tests (red). 2. `git mv`, fix references, green. 3. Generator and `rest.md`. 4. Frontmatter on existing files. 5. Module pages. 6. Feature guides, diagrams, index. 7. Screenshots script and images. 8. README and LICENSE. 9. Reviewer subagent, `make check`.
