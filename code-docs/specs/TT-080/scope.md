---
title: "Scope: TT-080"
summary: "Publish the existing static landing page for v1.0.0 on GitHub Pages."
type: "spec"
status: "draft"
tags: ["spec", "tt-080"]
aliases: ["TT-080"]
related: ["[[0020-the-landing-page-is-a-separate-static-package]]", "[[specs/TT-079/scope]]"]
updated: 2026-12-30
---

# Scope for TT-080

## Goal

Publish the existing Tasks Tracker landing page for v1.0.0 at the default project URL, https://juanjomendez96.github.io/tasks.tracker/.

## In scope

- After the final merge, publish the v1.0.0 landing page through a dedicated GitHub Pages workflow. Build with `make site` using the release version and upload only `site/dist/`.
- Run the site tests locally. Verify the live project URL in a signed-out browser on desktop and mobile, including images, fonts, links, version and the interactive demo under `/tasks.tracker/`.
- Link the published site from the README and document how to republish it for later releases.
- Record the workflow trigger and the order of the manual release and Pages deployment after the maintainer decides them.

## Out of scope

Restoring GitHub Actions CI or automated releases, changing TT-079 local checks or the manual release tooling, deploying the application or its API, redesigning the landing page, and using a custom domain.

## Affected software items

| Item | Safety class | How it is affected |
|---|---|---|
| Landing page ([ADR-0020](../../adr/0020-the-landing-page-is-a-separate-static-package.md)) | A | Publishes the existing static build through GitHub Pages. |

## Regulatory impact screen

| Question | Answer | Notes |
|---|---|---|
| Can this affect patient safety or a clinical output? | No | The landing page has no clinical use. |
| Does this change collection, storage, sharing or deletion of personal or health data? | No | The public artifact contains the static site and its existing demo content. |
| Does this touch authentication, authorization, secrets, network exposure or logging? | Yes | Public hosting and Pages deployment permissions need review. |
| Does this affect GxP records or their audit trail? | No | The product has no GxP records. |
| Does this add or update third-party software? | Yes | GitHub Pages and the deployment actions must be assessed in design and risk review. |
| Does this change user-facing behavior, labeling or instructions for use? | Yes | The v1.0.0 site becomes publicly accessible, and the README and publishing instructions change. |

## Safety impact

The change has no clinical or patient safety impact.

## Proposed release addendum for G2+G3

Prepare the explicit v1.0.0 version and changelog in the final TT-080 PR after TT-081 lands. Use the existing scripts and preserve the generated commit links with a one-time merge commit for TT-080. Manually tag that merged commit and publish the GitHub release. The approval covers the release preparation and merge method.
