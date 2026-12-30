---
title: "Risk analysis: TT-081"
summary: "Screen inaccurate version reporting and inaccessible placement."
type: "spec"
status: "draft"
tags: ["spec", "tt-081"]
aliases: ["TT-081"]
related: []
updated: 2026-12-30
---

# Risk analysis for TT-081

### RISK-TT-081-01 — Incorrect version shown

A copied version string could drift from the build metadata, leading someone to report the wrong installed version. Control REQ-TT-081-01 takes the value from the frontend package manifest during the build. A browser check compares the rendered label to that manifest. Residual risk is low because the label reports the build that actually supplies the UI.

### RISK-TT-081-02 — Version text interferes with menu use

A version styled as an action could create an unexpected focus stop. Placement or low contrast could make the version difficult to read on a phone or in dark mode. Control REQ-TT-081-02 uses plain text in the shared signed-in menu and checks desktop and phone layouts in both modes. Residual risk is low because the text reuses the menu's existing typography and color tokens.

The Class A screen covers functional and usability risks. Clinical safety, personal data processing, GxP records and SOUP changes are not applicable. The display has no effect on access control, secrets, network exposure or logging.
