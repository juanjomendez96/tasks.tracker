---
title: "TT-080 Requirements"
summary: "Publish the landing page from stable release tags and keep release preparation manual."
type: "spec"
status: "draft"
tags: ["spec", "tt-080"]
aliases: []
related: ["[[specs/TT-080/scope]]"]
updated: 2026-12-30
---

# Requirements

### REQ-TT-080-01
When a stable GitHub release from v1.0.0 onward is published, the repository’s sole workflow shall build the tagged landing page with `make site` and deploy only `site/dist/` to the default GitHub Pages project URL. Source TT-080, RISK-TT-080-01.

### REQ-TT-080-02
Before building, the workflow shall verify that the release tag names a stable version, agrees with the tagged frontend version and points to a commit on the default branch. Source RISK-TT-080-02.

### REQ-TT-080-03
The deployment shall use a `github-pages` environment limited to version tags, with Pages write permission and an identity token granted only to the deploy job. Source RISK-TT-080-03.

### REQ-TT-080-04
The release maintainer shall generate the v1.0.0 version metadata and changelog with the existing scripts and publish a release whose tag points to the merged TT-080 commit with the generated changelog’s source commits preserved. Source G1 sequencing and proposed release addendum, RISK-TT-080-04.

### REQ-TT-080-05
The published site shall load its images and fonts, present working links, display v1.0.0 for the first deployment, and provide its interactive demo to a signed-out desktop and mobile visitor under `/tasks.tracker/`. Source TT-080, RISK-TT-080-05.

### REQ-TT-080-06
The README shall link to the public site, and the landing page guide shall document publication through future stable releases and how to rerun the current release’s Pages deployment. Source TT-080.

### REQ-TT-080-07
The deployed page’s social preview image shall resolve at an absolute URL on the project site. Source ADR-0020.

