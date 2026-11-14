---
title: "Requirements: TT-051"
summary: "Requirements of TT-051: make evidence posts only the branch's own screenshots; an explicit --dir is posted as it is."
type: "spec"
status: "done"
tags: ["spec", "tt-051"]
aliases: ["TT-051"]
related: []
updated: 2026-11-07
---

# Requirements: TT-051

_EARS wording. Status: G2 approved by the main session on the maintainer's behalf (delegation, 2026-11-07). Total: 2 requirements._

### REQ-TT-051-01: make evidence posts only the branch's own screenshots
- **Statement:** WHEN `scripts/publish_evidence.py` runs without `--dir`, it shall post only the PNGs in `e2e/evidence` that were written since the evidence commit was committed AND whose name is passed to `evidence(<page>, "<name>")` in an e2e spec file changed between `origin/main` and that commit (a `${...}` part of a template name matching any text); IF there are none, THEN it shall stop and say so.
- **Type:** functional
- **Source:** ticket, Expected outcome; scope.md D1, D2, D4
- **Acceptance criteria:**
  - `evidence_names` finds names in `"..."`, `'...'` and template quotes, over several lines and any page variable, and turns `${...}` into a wildcard.
  - `changed_specs` keeps only `e2e/**/*.spec.ts` paths from a diff's names.
  - `select` returns the sorted PNGs whose stem matches a name; others (and non-PNGs) are left out.

### REQ-TT-051-02: an explicit --dir is posted as it is
- **Statement:** WHEN `--dir` is given, the script shall post every PNG in that folder.
- **Type:** functional
- **Source:** maintainer brief ("keeping `--dir` working"); scope.md D3
- **Acceptance criteria:**
  - `screenshots(folder, since=None, names=None)` returns every PNG in the folder.
