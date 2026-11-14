---
title: "TT-074 verification"
summary: "Which test verified which requirement of TT-074, with commit, date and result."
type: "spec"
status: "done"
tags: ["spec", "tt-074"]
aliases: ["TT-074"]
related: []
updated: 2026-11-14
---

# Verification: TT-074

| Test | Requirement | Command | Commit | Date | Result |
|---|---|---|---|---|---|
| TEST-TT-074-01 | REQ-TT-074-01 | `python3 -m unittest tests.test_code_docs` (Frontmatter) | working tree | 2026-11-14 | pass |
| TEST-TT-074-02 | REQ-TT-074-02 | `python3 -m unittest tests.test_code_docs` (Frontmatter) | working tree | 2026-11-14 | pass |
| TEST-TT-074-03 | REQ-TT-074-03 | `python3 -m unittest tests.test_code_docs` (Pages) | working tree | 2026-11-14 | pass |
| TEST-TT-074-04 | REQ-TT-074-04 | `make test` (`backend/tests/test_rest_docs.py`) | working tree | 2026-11-14 | pass |
| TEST-TT-074-05 | REQ-TT-074-05 | `python3 -m unittest tests.test_code_docs` (Links) | working tree | 2026-11-14 | pass |
| TEST-TT-074-06 | REQ-TT-074-06 | `python3 -m unittest tests.test_code_docs` (Links) | working tree | 2026-11-14 | pass |
| TEST-TT-074-07 | REQ-TT-074-07 | `python3 -m unittest tests.test_changes tests.test_pre_push` | working tree | 2026-11-14 | pass |
| TEST-TT-074-08 | REQ-TT-074-08 | `python3 -m unittest tests.test_code_docs` (Landing) | working tree | 2026-11-14 | pass |
| TEST-TT-074-09 | REQ-TT-074-09 | `python3 -m unittest tests.test_code_docs` (Landing) | working tree | 2026-11-14 | pass |
| TEST-TT-074-10 | REQ-TT-074-10 | `python3 -m unittest tests.test_code_docs` (Landing) | working tree | 2026-11-14 | pass |
| TEST-TT-074-11 | REQ-TT-074-11 | `python3 -m unittest tests.test_code_docs` (Landing); `make screenshots` | working tree | 2026-11-14 | pass |
| TEST-TT-074-12 | REQ-TT-074-12 | `python3 -m unittest tests.test_code_docs` (Pages) | working tree | 2026-11-14 | pass |
| TEST-TT-074-13 | REQ-TT-074-13 | `python3 -m unittest tests.test_code_docs` (Pages, with `dot`) | working tree | 2026-11-14 | pass |
| TEST-TT-074-14 | REQ-TT-074-14 | `python3 -m unittest tests.test_code_docs` (Pages) | working tree | 2026-11-14 | pass |

The drift tests were seen failing before the move (missing `code-docs/`, old paths, no frontmatter), then passing.
Nine relative link targets in three frozen specs (TT-007, TT-009, TT-011) were corrected from `docs/adr/` to `adr/`:
a path fix, no wording changed.

Fresh-eyes review (sonnet, read only): no blocking finding. Fixed: a stale "`docs/` or `specs/`" in the
running-the-stack guide, link labels that still said `docs/mcp-tools.md`, the ADR paths in the index, and an
optional-chaining guard in the screenshot script's cleanup. Not changed: the guide says the MCP SDK is 2.x,
as CLAUDE.md does, although `pyproject.toml` pins `mcp>=1.2`.
