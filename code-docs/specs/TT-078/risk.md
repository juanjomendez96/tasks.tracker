---
title: "Risk: TT-078"
summary: "Risk of TT-078: Someone looks for Users and does not find the page."
type: "spec"
status: "done"
tags: ["spec", "tt-078"]
aliases: ["TT-078"]
related: []
updated: 2026-11-23
---

# Risk: TT-078

_Status: G2 approved by the maintainer in advance ("go full automatic, it is a small change", 2026-11-23)._

### RISK-TT-078-01: Someone looks for Users and does not find the page
- **Category:** usability
- **Hazard / threat:** an application admin used to "Users" does not recognise the renamed item.
- **Sequence of events:** they open the account menu or type "users" in ⌘K and see no such item.
- **Harm:** a short delay before managing an account; no data or access is affected.
- **Severity:** negligible  **Probability:** low  **Risk before mitigation:** acceptable
- **Control:** REQ-TT-078-01 (one name everywhere, in the menu's Administration group with the same icon and address, so links and bookmarks keep working)
- **Residual risk:** acceptable.
