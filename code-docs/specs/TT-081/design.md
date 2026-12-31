---
title: "Design: TT-081"
summary: "Bundle the package version and render it as account menu metadata."
type: "spec"
status: "draft"
tags: ["spec", "tt-081"]
aliases: ["TT-081"]
related: []
updated: 2026-12-30
---

# Design for TT-081

Vite reads the `version` from `frontend/package.json` in its existing config and exposes only that string as a typed build constant. Both the development server and production build use the same config. The shared `UserMenu` renders `v<version>` below the app role in the existing identity block, using its small secondary text styles. The line is a plain paragraph with no focus target or menu item role. It sits outside the role-specific section and the trigger.

| Decision | Rationale | Rejected alternatives |
|---|---|---|
| Use Vite's existing build config for REQ-TT-081-01 | The installed frontend supplies its own version and release tooling already updates its manifest. | A hardcoded string would drift. A runtime endpoint would add a dependency and could report a separately deployed backend's version. |
| Use the shared account menu identity block for REQ-TT-081-02 | The desktop sidebar, collapsed rail and phone top bar use the same menu content. | A workspace badge would occupy space while the menu is closed. A disabled menu item would present metadata as a control. |

The change is local to the existing Frontend item. There are no cross-item interfaces, architecture decisions requiring an ADR, or SOUP changes.
