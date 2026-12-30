---
title: "ADR-0021: Publish the landing page with stable releases"
summary: "Deploy the tagged static artifact to GitHub Pages after maintainers publish stable releases."
type: "adr"
status: "Accepted"
tags: ["adr", "decision"]
aliases: ["ADR-0021"]
related: ["[[0020-the-landing-page-is-a-separate-static-package]]", "[[specs/TT-080/scope]]"]
updated: 2026-12-30
---

# ADR-0021 Publish the landing page with stable releases

- **Status** Accepted
- **Change** TT-080
- **Requirements** REQ-TT-080-01, REQ-TT-080-02, REQ-TT-080-03, REQ-TT-080-07
- **Risks** RISK-TT-080-01, RISK-TT-080-02, RISK-TT-080-03, RISK-TT-080-05
- **Software item** Landing page (Class A)

[ADR-0020](0020-the-landing-page-is-a-separate-static-package.md) established a portable static artifact and deferred hosting. Publish that artifact at the default GitHub Pages project URL. A stable GitHub release triggers the build from its tag with `make site`. Stage only `site/dist/` and deploy it using the GitHub Pages environment with version-tag rules. GitHub Actions performs only site publication. Maintainers run verification and prepare, tag and publish releases locally. The deployed page uses the canonical Pages address for its Open Graph image.

A default-branch trigger would deploy development changes. A tag-push trigger could deploy before the release is published. A publishing branch would add generated assets to repository history.

[GitHub Pages workflow documentation](https://docs.github.com/en/pages/getting-started-with-github-pages/using-custom-workflows-with-github-pages)
