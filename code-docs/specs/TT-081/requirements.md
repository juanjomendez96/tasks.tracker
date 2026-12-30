---
title: "Requirements: TT-081"
summary: "Build version and placement requirements for the account menu."
type: "spec"
status: "draft"
tags: ["spec", "tt-081"]
aliases: ["TT-081"]
related: []
updated: 2026-12-30
---

# Requirements for TT-081

### REQ-TT-081-01 — Frontend build version

- **Statement:** When a signed-in user opens the account menu, the frontend shall display its build version as `v<version>`.
- **Type:** Functional.
- **Source:** [Scope](scope.md) and RISK-TT-081-01.
- **Acceptance criteria:** The displayed value matches the version in the frontend package manifest used for the build. Each new build picks up that manifest's version with no separate hardcoded string or runtime request.

### REQ-TT-081-02 — Discreet and accessible account menu placement

- **Statement:** When a signed-in user opens the account menu on desktop or mobile, the frontend shall present the version as readable, non-interactive text.
- **Type:** Usability.
- **Source:** [Scope](scope.md) and RISK-TT-081-02.
- **Acceptance criteria:** The text is available to every signed-in role, legible in light and dark modes, and excluded from menu keyboard navigation and tab order. The closed account menu and workspace layouts are preserved.
