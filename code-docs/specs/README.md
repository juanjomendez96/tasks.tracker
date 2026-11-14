---
title: "Specs"
summary: "How the spec folder of each change is laid out, and how requirement, risk and test ids are built."
type: "guide"
tags: ["spec", "process"]
aliases: ["specs"]
related: ["[[sdlc]]", "[[config]]", "[[traceability]]"]
updated: 2026-11-02
---

# Specs

This folder holds the spec of each change, one folder per ticket key. The process is described in
[samd/sdlc.md](../samd/sdlc.md); the software items and their safety classes are in
[samd/config.md](../samd/config.md).

## Layout

```
code-docs/specs/
  README.md          this file
  TT-004/            one folder per ticket, created at intake
    scope.md         goal, in and out of scope, regulatory impact screen (gate G1)
    requirements.md  REQ-TT-004-NN, one EARS sentence each (gate G2)
    risk.md          RISK-TT-004-NN, each with its control (gate G2)
    design.md        approach and decisions (gate G3)
    tasks.md         ordered tasks, each with its requirement and test ids
    verification.md  one row per TEST id with commit and date; review findings
    log.md           append-only record of phases, gates and agent work
```

A folder is created when a ticket is started, from the templates in
`.agents/skills/sdd/assets/templates/`. Do not create folders ahead of time.

## Ids

Every id is built from the ticket key, so it can be traced back to its change:

| Id | Meaning | Example |
|---|---|---|
| `REQ-<KEY>-NN` | a requirement | `REQ-TT-004-01` |
| `RISK-<KEY>-NN` | a risk, threat or hazard | `RISK-TT-004-01` |
| `TEST-<KEY>-NN` | a test that verifies a requirement | `TEST-TT-004-01` |

Numbers are never reused. A removed requirement keeps its number, marked as removed.

Tests carry their ids in the name or the docstring, so that the checker can link them:

```python
def test_rejects_empty_title():
    """TEST-TT-004-01 verifies REQ-TT-004-01."""
```

ADRs are not part of a ticket folder. They live project-wide in [adr/](../adr/) as
`NNNN-<slug>.md` and are cited from the spec by their number.

## Checking

Run the trace check from the repository root:

`python3 .agents/skills/sdd/scripts/trace_check.py --key TT-004`

It exits 1 on any gap. Run `--write-matrix` without `--key` to regenerate
[samd/traceability.md](../samd/traceability.md). That file is generated; do not edit it by hand.
