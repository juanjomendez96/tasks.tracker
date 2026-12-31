---
title: "Activity log: TT-080"
summary: "Record the TT-080 deployment decisions and evidence."
type: "spec"
status: "draft"
tags: ["spec", "tt-080"]
aliases: []
related: ["[[specs/TT-080/scope]]"]
updated: 2026-12-30
---

# Activity log for TT-080

| Timestamp (UTC) | Phase | Actor | Action | Artifact |
|---|---|---|---|---|
| 2026-12-30T19:03Z | 0 | Codex (GPT-6) | Registered the isolated worktree session and mapped the change to the Class A landing page in ADR-0020. | feat/tt-080-github-pages, tracker session 100 |
| 2026-12-30T19:04Z | 1 | Codex (GPT-6) | Drafted G1 scope. Workflow trigger and release order await maintainer decision. | scope.md |
| 2026-12-30T19:05Z | 1 | maintainer | G1 approved via “yes” to the scopes and sequence. TT-081 precedes TT-080 and a manually published stable release triggers Pages. | scope.md |
| 2026-12-30T19:06Z | 2+3 | Codex (GPT-6) | Drafted requirements, risk, design, tasks and ADR. Proposed explicit v1.0.0 metadata and a one-time merge commit to preserve generated changelog links. | requirements.md, risk.md, design.md, tasks.md, ADR-0021 |
| 2026-12-30T19:07Z | 2+3 | maintainer | G2+G3 approved via “go ahead”, including the release addendum and one-time merge commit. | requirements.md, risk.md, design.md, tasks.md, ADR-0021 |
| 2026-12-30T19:08Z | 4 | Codex (GPT-6) | Workflow contract and allowlist tests failed for the missing workflow, then passed with the pinned Pages workflow. | tests/test_ci_workflow.py, .github/workflows/pages.yml |
| 2026-12-30T19:09Z | 4 | Codex (GPT-6) | Desktop and phone subpath checks passed against the existing build. The social image test failed on the relative image URL, as expected. The documentation test failed on the missing README link. | e2e/site/tests, tests/test_ci_workflow.py |
| 2026-12-30T19:11Z | 5 | Codex (GPT-6) | Review identified that the default concurrency queue can discard a pending release. Saw the queue regression test fail, then enabled the extended queue. Corrected vault index and wikilinks after the documentation drift tests identified them. | pages.yml, tests/test_ci_workflow.py, code-docs/README.md |
| 2026-12-30T19:18Z | 5 | Codex (GPT-6) | Full local verification passed through unit tests. App browser suite passed 314 of 315 cases and reproduced the known phone roadmap assertion. Separate landing page verification passed all 100 cases. Ticket trace is clean. | verification.md |
| 2026-12-31T08:02Z | 5+6 | Codex | Integrated PRs #67 and #68. Generated v1.0.0 with the approved scripts, checked all nine changelog references, rebuilt and verified 2477138. G4 pending. | verification.md, CHANGELOG.md |
| 2026-12-31T08:05Z | 6 | user (maintainer) | G4 approved for TT-080, the reviewed PR and publication of v1.0.0. | verification.md |
