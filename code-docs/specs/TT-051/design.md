---
title: "Design: TT-051"
summary: "Status: G2+G3 approved by the main session on the maintainer's behalf (delegation, 2026-11-07). No ADR (a fix inside ADR-0011's tooling)."
type: "spec"
status: "done"
tags: ["spec", "tt-051"]
aliases: ["TT-051"]
related: []
updated: 2026-11-07
---

# Design: TT-051

_Status: G2+G3 approved by the main session on the maintainer's behalf (delegation, 2026-11-07). No ADR (a fix inside ADR-0011's tooling)._

## Approach
`scripts/publish_evidence.py` (stdlib):
- `evidence_names(text) -> list[str]`: regex over ``evidence(<page>, "<name>")`` with `"`, `'` or a
  backtick; each `${...}` becomes `*` (an `fnmatch` pattern).
- `changed_specs(paths) -> list[str]`: the paths under `e2e/` ending in `.spec.ts`.
- `screenshots(folder, since=None, names=None) -> list[str]`: sorted PNG names; `since` keeps those
  written at or after it (TT-043's `fresh`, folded in), `names` keeps those whose stem matches a pattern.
- `main`: without `--dir`, `names` = the `evidence_names` of `git show <sha>:<path>` for each
  `changed_specs(git diff --name-only origin/main...<sha>)` (a path deleted at `<sha>` is skipped), and
  `since` = the commit time; with `--dir`, neither. None left: exit with a message naming the changed
  specs and saying to run `make e2e evidence` or pass `--dir`.

## Decisions
| Decision | Rationale | Rejected alternatives (one line each) | ADR |
|---|---|---|---|
| Names from changed spec files (D1) | The ticket's example; file level keeps a changed test's old screenshot. | Added diff lines only: drops a changed test that kept its screenshot. | |
| Template parts as wildcards (D2) | Covers `theme.spec.ts`. | Ignore templates: loses those screenshots. | |
| `--dir` posts its folder (D3) | The hand-picked workaround keeps working. | Same filters for `--dir`: refuses a deliberate pick. | |
| One `screenshots` function replaces `fresh` | One place decides the selection. | A second filter function beside `fresh`. | |

## Software items and interfaces
| Item | Change | Interface / contract | Requirements |
|---|---|---|---|
| `scripts/publish_evidence.py` | selection | `make evidence`, `--dir` | REQ-TT-051-01, REQ-TT-051-02 |
| CLAUDE.md, README | evidence lines | | REQ-TT-051-01 |

## SOUP changes
None.
