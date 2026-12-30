---
title: "Requirements: TT-079"
summary: "Remove hosted runs and preserve local checks and release tools."
type: "spec"
status: "draft"
tags: ["spec", "tt-079"]
aliases: ["TT-079"]
related: []
updated: 2026-12-30
---

# Requirements for TT-079

### REQ-TT-079-01
The repository shall contain no GitHub Actions workflow YAML files. Source TT-079.

### REQ-TT-079-02
The local pre-push hook shall retain its docs-only shortcut and full checks for code changes. Source RISK-TT-079-01.

### REQ-TT-079-03
Maintainers shall be able to prepare releases locally using the existing version, changelog and version-update scripts. Source RISK-TT-079-02.
