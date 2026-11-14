---
title: "Risk: TT-074"
summary: "Risk of TT-074: A reference to an old path survives the move; The SDD skill breaks (hard-coded specs/) or a local edit.; A screenshot shows real data or a secret and 4 more."
type: "spec"
status: "done"
tags: ["spec", "tt-074"]
aliases: ["TT-074"]
related: []
updated: 2026-11-13
---

# Risk: TT-074

### RISK-TT-074-01: A reference to an old path survives the move
- **Control:** REQ-TT-074-06, REQ-TT-074-05 and REQ-TT-074-07.

### RISK-TT-074-02: The SDD skill breaks (hard-coded `specs/`) or a local edit is lost on `make skills-sync`
- **Control:** REQ-TT-074-08 (decision D-SDD in design.md: an option upstream).

### RISK-TT-074-03: A screenshot shows real data or a secret
- **Control:** REQ-TT-074-11 (demo project only, deleted afterwards; the images are looked at before G4).

### RISK-TT-074-04: Images bloat the repository
- **Control:** REQ-TT-074-11 (size budget tested).

### RISK-TT-074-05: Docs describe what the code no longer does
- **Control:** REQ-TT-074-03 and REQ-TT-074-04 (drift tests); module pages are written from the code read on main.

### RISK-TT-074-06: Frontmatter edits change an Accepted ADR or a frozen spec
- **Control:** REQ-TT-074-01 (metadata only; bodies untouched, checked when reviewing the diff).

### RISK-TT-074-07: Personal details leak into the LICENSE or docs
- **Control:** REQ-TT-074-10.
