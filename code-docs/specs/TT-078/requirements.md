---
title: "Requirements: TT-078"
summary: "Requirements of TT-078: The page is named Administration wherever it is offered; The page's views are Users and Access."
type: "spec"
status: "done"
tags: ["spec", "tt-078"]
aliases: ["TT-078"]
related: []
updated: 2026-11-23
---

# Requirements: TT-078

_EARS wording. Status: G2 approved by the maintainer in advance ("go full automatic, it is a small change", 2026-11-23). Total: 2 requirements._

### REQ-TT-078-01: The page is named Administration wherever it is offered
- **Statement:** Where the application offers the page at `/admin/users` to an application admin (the account menu item and the ⌘K page row), the UI shall name it "Administration", and the page's heading shall read "Administration"; nothing shall offer it as "Users".
- **Type:** functional
- **Source:** ticket; D1, D2, D3
- **Acceptance criteria:** the account menu lists "Administration" under the Administration group and no "Users" item; ⌘K offers "Administration" and no "Users" row; the page's `h1` is "Administration"; the open page is marked on the menu item and the trigger's title ends in "Administration".

### REQ-TT-078-02: The page's views are Users and Access
- **Statement:** The Administration page shall name its two views "Users" (the default, the list of accounts) and "Access", and shall label its search box "Search users".
- **Type:** functional
- **Source:** ticket; D3, D5
- **Acceptance criteria:** the View group's buttons read "Users" and "Access", Users pressed by default; `view=access` still opens Access; the search box is found by the label "Search users".
