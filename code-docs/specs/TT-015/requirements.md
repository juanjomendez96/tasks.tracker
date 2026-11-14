---
title: "Requirements: TT-015"
summary: "Requirements of TT-015: Quick filter changes are all kept; Other parameters are left alone."
type: "spec"
status: "done"
tags: ["spec", "tt-015"]
aliases: ["TT-015"]
related: []
updated: 2026-11-03
---

# Requirements: TT-015

_EARS wording. Status: draft for gate G2. Total: 2 requirements._

### REQ-TT-015-01: Quick filter changes are all kept
- **Statement:** WHEN two filters of the Roadmap, Analytics or Ideas page are changed one right after the other, the page shall keep both changes in the URL and show the list for both.
- **Type:** data integrity
- **Source:** scope.md problem report; RISK-TT-015-01 control
- **Acceptance criteria:**
  - Two `change` events dispatched in the same tick leave both values in the URL, on each of the three pages.
  - Clearing one filter and setting another in the same tick leaves the first cleared.

### REQ-TT-015-02: Other parameters are left alone
- **Statement:** WHEN one filter changes, the page shall keep every other URL parameter as it was.
- **Type:** functional
- **Source:** scope.md
- **Acceptance criteria:**
  - The existing URL tests of the three pages still pass (zoom, window, board, tag, `idea=`).
