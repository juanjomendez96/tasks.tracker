---
title: "Scope: TT-079"
summary: "Stop spending GitHub Actions minutes on pull requests and releases."
type: "spec"
status: "draft"
tags: ["spec", "tt-079"]
aliases: ["TT-079"]
related: []
updated: 2026-12-30
---

# Scope for TT-079

Remove the CI and release workflows, their unused helpers and obsolete tests. Keep local verification, the pre-push hook and manual release scripts. Update current developer instructions.

This Class A tooling change leaves application code, database, APIs, existing tags and releases, repository settings and historical records alone. It removes the automated release token's write access with its job. No new dependencies, personal data processing, clinical impact or GxP records are involved.
