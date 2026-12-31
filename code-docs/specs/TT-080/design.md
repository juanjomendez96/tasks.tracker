---
title: "TT-080 Design"
summary: "Build the tagged static site on GitHub Actions and deploy it using the Pages environment."
type: "spec"
status: "draft"
tags: ["spec", "tt-080"]
aliases: []
related: ["[[specs/TT-080/scope]]"]
updated: 2026-12-30
---

# Design

See [proposed ADR-0021](../../adr/0021-publish-the-landing-page-with-stable-releases.md). No runtime interfaces change.

## Workflow

Use `.github/workflows/pages.yml` and the `release` event’s `published` activity with a stable-release job guard. Validate the tag against the stable v1.0.0-or-later form and frontend package version, and confirm the checked-out event commit is an ancestor of the default branch. Check out the event SHA with enough history to verify ancestry, and disable persisted checkout credentials. Build with Node.js 24 LTS and `make site`. Upload only `site/dist/`. The dependent deploy job grants Pages and identity-token write permissions, uses the `github-pages` environment and exposes the deployment URL. Build grants only contents read. The workflow queue serializes deployments and retains pending runs. Configure Pages source to GitHub Actions and explicitly allow version tag refs in the environment. The workflow consumes published releases, so release creation happens through the maintainer’s GitHub CLI credentials.

Use official checkout, setup-node, upload-pages-artifact and deploy-pages actions. Latest official releases checked at design time are v7.0.1, v7.2.0, v5.0.1 and v5.0.1 respectively. Review their upstream release notes and commit identities before pinning to immutable SHAs.

Retain the relative Vite base. Derive the absolute Open Graph image URL from the built hero preload asset under the canonical Pages URL, keeping the image bytes in the existing generated asset.

## Release preparation

After TT-081 is merged, incorporate the upstream branch and finish functional TT-080 commits. Generate the 1.0.0 entry and notes from the latest reachable upstream release tag after confirming upstream has no v1.0.0 tag or release. Run `set_version.py 1.0.0` and commit the metadata as `chore(release): v1.0.0`. Run verification with versioned inputs and merge TT-080 with a merge commit to preserve all changelog commit SHAs. Confirm the merged commit contains the reviewed metadata and no intervening changes omitted from its release notes. Tag that exact commit, push the tag and publish the release manually with the generated notes. Setup of Pages and its deployment environment precedes publishing. A stale base or new upstream version means regenerate the release preparation before publication.

Rejected alternatives

- Squash TT-080 with prepared metadata because its branch commit SHAs would disappear from main history.
- Squash TT-080 and generate notes from merged history in a separate release PR. This preserves PR-based changelog entries but adds another final merge.
- Compute a major bump from a synthetic breaking-change annotation. This would misrepresent the changes.
- Use tag-push or default-branch push events. Those can deploy before a release is published.
- Move the build output to a publishing branch. That adds generated files and a second deployment mechanism.

## Verification phases

Run the deploy contract tests, site suite, full local checks and a signed-out preview under the project subpath before G4. Actual GitHub environment configuration, tag publication, workflow execution and signed-out production checks occur after the authorized merge and are recorded as release evidence.
