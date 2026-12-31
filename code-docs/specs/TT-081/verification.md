---
title: "Verification: TT-081"
summary: "Browser test results, production bundle check and independent review for TT-081."
type: "spec"
status: "draft"
tags: ["spec", "tt-081"]
aliases: ["TT-081"]
related: []
updated: 2026-12-30
---

# Verification for TT-081

Both new browser tests opened the account menu and failed on the missing `v0.0.54` label
before implementation. Both passed after implementation and again in the full app browser run.

| Test | Requirement | Command | Commit | Date | Result |
|---|---|---|---|---|---|
| TEST-TT-081-01 | REQ-TT-081-01, REQ-TT-081-02 | `make check`, desktop account menu | 7184f1f | 2026-12-30 | pass |
| TEST-TT-081-02 | REQ-TT-081-01, REQ-TT-081-02 | `make check`, phone account menu in light and dark modes | 7184f1f | 2026-12-30 | pass |

## Local verification

`make check` passed 624 backend tests, Ruff, Alembic, frontend and tooling typechecks,
the production frontend build and 154 unit tests. The production JavaScript contains the
manifest value `0.0.54` as account menu text. The three Playwright captures are
`app-version-desktop.png`, `app-version-phone-light.png` and `app-version-phone-dark.png`.

The app browser run passed 316 of 317 tests and reproduced the [TT-079 phone roadmap failure](../TT-079/verification.md).
At the end of December, the month label's sticky containing block has less remaining width
than its text, so the label starts at 114.64 px against the 140 px minimum and sits partly
behind the task rail. The account menu checks passed.
A separate `make site-e2e` passed all 99 tests.

`make trace KEY=TT-081` reports zero gaps. The regenerated project matrix retains the
18 historical gaps recorded during [TT-079 verification](../TT-079/verification.md).

## Verification after TT-082

On 2026-12-31, commit 60dc264 included the merged roadmap fix from PR #67. The local `CI=1 make check` run passed 624 backend tests, Ruff, Alembic, all type checks, the production build, 154 unit tests, 318 app browser tests and 99 site tests. No browser case needed a retry. The account menu matched v0.0.54 and the roadmap boundary test passed. Both TT-081 requirements have zero trace gaps.

## Independent review

The reviewer found no actionable code or test gaps in 7184f1f. The reviewer checked
the Vite build configuration against the Node 22 production build and the shared
menu's non-focusable text placement.

## Release review (G4)

- **Approved by (role):** Maintainer, 2026-12-31.
- **Signature / QMS record:** Not applicable.
