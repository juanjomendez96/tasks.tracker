---
title: "Verification: TT-079"
summary: "Record results for removal and local tooling."
type: "spec"
status: "draft"
tags: ["spec", "tt-079"]
aliases: ["TT-079"]
related: []
updated: 2026-12-30
---

# Verification for TT-079

The regression test failed first with both workflow paths. After removal, all 50 focused tests passed.
A separate check with a temporary GITHUB_OUTPUT file confirmed that the version script now prints JSON without writing workflow output.

| Requirement | Test | Commit | Date | Result |
|---|---|---|---|---|
| REQ-TT-079-01 | TEST-TT-079-01 workflow absence | e00dacb | 2026-12-30 | pass |
| REQ-TT-079-02 | TEST-TT-079-02 pre-push classification | e00dacb | 2026-12-30 | pass |
| REQ-TT-079-03 | TEST-TT-079-03 release scripts | e00dacb | 2026-12-30 | pass |

## Local verification

On the isolated tt-079 stack, make check passed 624 backend tests, Ruff, Alembic,
typechecks, build and 154 unit tests. The first browser run had three failures
(forecast, notifications and phone roadmap). With CI=1 and E2E_WORKERS=3, 314 of 315
app tests passed. The phone roadmap test at e2e/tests/phone/roadmap-range.spec.ts:25
failed again on retry. The month label started at 114.64 px against a minimum of 140 px.
The application and browser suite match main at ee24542. The full check remains red.
The separate make site-e2e run passed all 99 tests.

Manual rehearsal wrote release notes, changelog and all three version files in a temporary
directory. No release was published.

make trace KEY=TT-079 checked three requirements with zero gaps. The project matrix has
13 existing gaps plus five retired TT-035 CI requirements (01 through 05). Their historical
results remain in the original spec. The removed tests are available at ee24542.
