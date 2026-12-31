---
title: "TT-080 Risk"
summary: "Record controls for Pages publication, artifact scope and release integrity."
type: "spec"
status: "draft"
tags: ["spec", "tt-080"]
aliases: []
related: ["[[specs/TT-080/scope]]"]
updated: 2026-12-30
---

# Risk

Class A screening. The project is nonclinical, uses the existing synthetic demo and creates no GxP records.

### RISK-TT-080-01
A push, PR or prerelease publishes a change or reintroduces hosted CI. A broad artifact uploads unintended files.

Control: REQ-TT-080-01 confines workflow events, work and artifact path.

### RISK-TT-080-02
The wrong ref or inconsistent version publishes stale or unrelated content.

Control: REQ-TT-080-02 checks version and default-branch history before the build.

### RISK-TT-080-03
Unnecessary permissions broaden the effects of a compromised build dependency or incorrectly configured environment.

Control: REQ-TT-080-03 separates build and deploy permissions. Pin official actions to reviewed immutable SHAs.

### RISK-TT-080-04
Squash rewrites commit IDs recorded by the changelog generator. An implicit version calculation selects a pre-1.0 bump.

Control: REQ-TT-080-04 preserves the source commits and uses explicit version 1.0.0. Verify upstream refs before tagging and publication.

### RISK-TT-080-05
Project subpath breaks assets or interactive behavior.

Control: REQ-TT-080-05 verifies both viewport classes in a clean browser. REQ-TT-080-07 verifies the social preview image.
