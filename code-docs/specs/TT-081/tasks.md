---
title: "Tasks: TT-081"
summary: "Add and verify the version line with existing browser and documentation workflows."
type: "spec"
status: "draft"
tags: ["spec", "tt-081"]
aliases: ["TT-081"]
related: []
updated: 2026-12-30
---

# Tasks for TT-081

| # | Task | Requirements | Tests | Status |
|---|---|---|---|---|
| 1 | Write failing browser coverage, add the build constant and account menu label, then verify both layouts and update the docs. | REQ-TT-081-01, REQ-TT-081-02 | TEST-TT-081-01, TEST-TT-081-02 | done |

- TEST-TT-081-01 exercises a desktop signed-in account. Compare the version label to the manifest, check it appears only when the menu is open and verify keyboard navigation skips the text.
- TEST-TT-081-02 exercises a standard signed-in account on a phone. Compare the label to the manifest in light and dark modes and verify the text is readable and non-interactive. Capture screenshot evidence in both browser projects using `evidence`.
- Update the customization feature guide, project UI module guide and `CLAUDE.md` to describe where users find the version.
