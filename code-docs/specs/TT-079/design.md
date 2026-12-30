---
title: "Design: TT-079"
summary: "Remove both workflow definitions and keep local verification."
type: "spec"
status: "draft"
tags: ["spec", "tt-079"]
aliases: ["TT-079"]
related: []
updated: 2026-12-30
---

# Design for TT-079

Delete both YAML files and test for either YAML suffix. Retain the docs-only path decision used by the hook. Remove job-selection outputs and workflow-only assertions. Keep the release scripts and document their manual use. Disabling triggers alone would leave unused workflows in the repository. No application interfaces change.
