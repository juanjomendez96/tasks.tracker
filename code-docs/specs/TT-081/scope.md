---
title: "Scope: TT-081"
summary: "Show the installed frontend version in the account menu."
type: "spec"
status: "draft"
tags: ["spec", "tt-081"]
aliases: ["TT-081"]
related: []
updated: 2026-12-30
---

# Scope for TT-081

_Change type: Feature. Ticket: TT-081._

## Goal

Let users identify the version of Tasks Tracker they are running without using space on the workspace.

## Problem report

Not applicable to this feature.

## In scope

- Display the installed frontend build version as a small, read-only line in the existing account menu for every signed-in role on desktop and mobile.
- Use the version in `frontend/package.json` at build time and display it as `v<version>`. Future release version changes flow into the label when the frontend is built, without a separate hardcoded value or runtime request.
- Keep the label legible in light and dark modes and outside keyboard tab order. Preserve the closed menu and workspace layouts.
- Verify the displayed version with Playwright, capture screenshot evidence and document where to find it.

## Out of scope

- The v1.0.0 version bump, release tag and publication belong to the release process.
- Login-screen labels, persistent badges, release notes links, update checks, backend version reporting and release automation changes.

## Affected software items

| Item | Safety class | How it is affected |
|---|---|---|
| Frontend | A | The existing account menu displays the frontend package version bundled at build time. |

## Regulatory impact screen

| Question | Answer | Notes |
|---|---|---|
| Can this change affect patient safety or a clinical output? (ISO 14971) | No | The product has no clinical function. |
| Does it change how personal or health data is collected, stored, shared or deleted? (GDPR) | No | The label contains package metadata only. |
| Does it touch authentication, authorization, secrets, network exposure or logging? (ISO 27001) | No | The label is bundled into the frontend and rendered in the existing signed-in menu without permission or network changes. |
| Does it create, change or delete a GxP record or its audit trail? (ALCOA+) | No | The label does not affect stored records. |
| Does it add or update third-party software (SOUP)? (IEC 62304) | No | The change uses the installed frontend tooling and menu. |
| Does it change user-facing behavior, labeling or instructions for use? | Yes | The account menu displays a new version label, and documentation describes where to find it. |

## Safety impact

The version label has no clinical safety impact. Phase 2 will screen the risk of displaying incorrect or inaccessible version information.
