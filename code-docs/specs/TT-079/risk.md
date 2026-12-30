---
title: "Risk analysis: TT-079"
summary: "Local checks and manual releases require maintainer attention."
type: "spec"
status: "draft"
tags: ["spec", "tt-079"]
aliases: ["TT-079"]
related: []
updated: 2026-12-30
---

# Risk analysis for TT-079

### RISK-TT-079-01
Without hosted checks a regression could merge. Control REQ-TT-079-02 retains the hook and G4 still requires make check. Bypassing the hook remains possible.

### RISK-TT-079-02
Maintainers could miss a release after merging. Control REQ-TT-079-03 retains the tools and documents how to run them. Publication timing remains manual.
