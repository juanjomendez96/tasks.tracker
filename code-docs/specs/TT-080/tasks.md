---
title: "TT-080 Tasks"
summary: "Order the test-first changes and track final release verification."
type: "spec"
status: "draft"
tags: ["spec", "tt-080"]
aliases: []
related: ["[[specs/TT-080/scope]]"]
updated: 2026-12-30
---

# Tasks

| Task | Requirements | Tests | Work |
|---|---|---|---|
| 1 | REQ-TT-080-01, REQ-TT-080-02, REQ-TT-080-03 | TEST-TT-080-01 | Adapt the TT-079 regression guard to allow only the named Pages workflow while preserving the original trace markers. Add a red contract test for the published-stable release guard, ref/version check, build, artifact path and deployment permissions. |
| 2 | REQ-TT-080-05, REQ-TT-080-07 | TEST-TT-080-02, TEST-TT-080-03 | Extend the site's Playwright subpath coverage to prove relevant assets, fonts, links, version and demo. Start with a failing social preview image assertion and add the absolute metadata URL. |
| 3 | REQ-TT-080-06 | TEST-TT-080-04 | Add a failing documentation assertion, then link the site and document release-driven publishing. |
| 4 | REQ-TT-080-04 | TEST-TT-080-05 | Confirm the release metadata and changelog with a local acceptance check, starting with the existing version. Prepare the version and changelog from the final source commits with existing scripts. |
| 5 | REQ-TT-080-01, REQ-TT-080-03, REQ-TT-080-04, REQ-TT-080-05, REQ-TT-080-07 | TEST-TT-080-06 | After authorization and merge, verify Pages settings, release tag correlation, workflow result and signed-out desktop and mobile behavior on the live project URL. |

Tasks 1–3 are implemented and verified locally. Task 4 passed in a temporary rehearsal and awaits the final TT-081 merge for actual release metadata. Task 5 awaits publication.
