---
title: "Software development lifecycle"
summary: "How a change moves from an idea to a release: the spec-driven flow, its gates G1 to G4, the spec folder, the pre-push checks, the PR and the release."
type: "guide"
tags: ["samd", "process", "sdlc"]
aliases: ["sdlc", "development lifecycle"]
related: ["[[config]]", "[[traceability]]", "[[0002-adopt-spec-driven-development]]"]
updated: 2026-11-06
---

# Software development lifecycle

This guide describes how a change moves through Tasks Tracker, from an idea to a release. It is the
spec-driven development (SDD) flow from `.agents/skills/sdd/`, kept in a light form: Tasks Tracker is
not a medical device, so every software item is IEC 62304 Class A (see [config.md](config.md)). The
structure, ids and gates stay the same so that the record of each change is complete.

Read [AGENTS.md](../../AGENTS.md) first for the working agreements: TDD, KISS, YAGNI and the
definition of done.

All documentation lives in `code-docs/`, an Obsidian vault with an index in [README.md](../README.md). Every
file there starts with a frontmatter block (`title`, `summary`, `type`, `tags`, `aliases`, `related`, `updated`,
and `source` or `status` where they apply). Once an ADR or a spec is approved, only that metadata block may
change; its body never does.

## The flow

```dot
digraph sdlc {
  rankdir=TB;
  node [shape=box, style=rounded];
  idea     [label="1. Idea\n(add_idea)"];
  task     [label="2. Task with key\n(promote_idea, e.g. TT-004)"];
  wt       [label="3. Worktree and branch\n(docs/, fix/ or feat/)"];
  spec     [label="4. code-docs/specs/TT-004/\nscope, requirements, risk, design, tasks"];
  g1       [label="G1  scope", shape=diamond];
  g23      [label="G2 + G3  requirements, risk, design\n(Class A: one approval)", shape=diamond];
  build    [label="5. Build test-first\nred, green, one commit per task"];
  verify   [label="6. Verify\nmake trace KEY=TT-004"];
  g4       [label="G4  release review", shape=diamond];
  push     [label="7. git push\npre-push hook: checks + e2e locally"];
  pr       [label="8. PR with pr-description template\n+ make evidence (screenshots)"];
  ci       [label="9. CI (ci.yml)\nchecks, backend, frontend"];
  merge    [label="10. Squash-merge\nPR title decides the release"];
  rel      [label="11. release.yml\nversion, CHANGELOG, tag, GitHub release"];
  migrate  [label="12. make migrate\n(only if the PR has a migration)"];
  done     [label="13. Task to Done,\nremove the worktree"];

  idea -> task -> wt -> spec -> g1 -> g23 -> build -> verify -> g4 -> push -> pr -> ci -> merge;
  merge -> rel;
  merge -> migrate [label="if migration"];
  rel -> done;
  migrate -> done;
}
```

## Steps

1. **Capture an idea.** Add it with `add_idea` (or in the Ideas view) with a title and project. An
   idea holds the problem, the expected outcome, impact and effort.

2. **Promote it to a task.** When the idea is ready to build, promote it onto a board with
   `promote_idea`. The task gets a key such as `TT-004`: the project key plus a number that counts
   per project. Use the key for everything that follows. Search first (`search_tasks`) so that you
   update an existing task rather than create a duplicate.

3. **Create a worktree and a branch.** Each task is done on its own git worktree and branch, named
   by type: `docs/tt-004-...`, `fix/tt-004-...` or `feat/tt-004-...`. Where the change needs running
   code, start its own docker compose stack, so that it never touches the dev database.

4. **Create the spec folder.** Make `code-docs/specs/TT-004/` from the templates in
   `.agents/skills/sdd/assets/templates/`. It holds `scope.md`, `requirements.md`, `risk.md`,
   `design.md`, `tasks.md`, `verification.md` and `log.md`. Start `log.md` at once and append to it
   as you go. Rows are never edited; a correction is a new row. See [specs/README.md](../specs/README.md)
   for the id scheme.

5. **Scope (gate G1).** Fill `scope.md`: goal, in scope, out of scope, the affected software items and
   the regulatory impact screen. Out of scope is required: name the tempting extras, so that YAGNI
   is enforced. For a bug fix, also fill the problem report (observed, expected, how to reproduce).
   The maintainer approves the scope, and the approval is logged.

6. **Requirements and risk (gate G2).** Write each requirement as one testable EARS sentence
   (`REQ-TT-004-01`, using "shall"). Write each risk or threat (`RISK-TT-004-01`) with its control,
   which is a requirement. Run the trace check here: missing tests are expected at this stage, but a
   risk without a control is not. The maintainer approves requirements and risk.

7. **Design and tasks (gate G3).** Write the simplest design that meets the requirements, and record
   each rejected alternative in one line. Split the work into ordered tasks in `tasks.md`; each task
   is one red-green-refactor cycle and one commit. Only what is listed in `tasks.md` gets built. If
   a decision is architecturally significant (it adds or changes a software item, adds a third-party
   component, changes how data is stored, or is hard to reverse), write an ADR in `code-docs/adr/` with
   the next free number and status `Proposed`.
   For a Class A change, G2 and G3 can be one approval. The maintainer approves them together and the
   log row reads `G2+G3 approved`. The ADRs of this change are set to `Accepted` at that point.

8. **Build test-first.** For each task, in order:
   1. Write the test first. Put the ids in the test name or its docstring, for example
      `"""TEST-TT-004-01 verifies REQ-TT-004-01."""`. Run it and confirm it fails for the stated
      reason: a missing behaviour, not an import or syntax error.
   2. Write the least code that makes the test pass. Refactor with the tests green.
   3. Run the test suite (`make test`; `make e2e` for UI behaviour, with a Playwright test and a
      screenshot via `evidence(page, "name")`). Before G4, `make check` runs all of it.
   4. Commit the task as `<type>(TT-004): <what>`, with the REQ ids in the body, and mark the task
      done in `tasks.md`.
   A bug fix starts with a regression test that reproduces the bug and fails on the current code.

9. **Verify.** Run the full suite and record one row per test in `verification.md`, with the commit
   and date. Then run the trace check:

   `make trace KEY=TT-004` (the skill's `trace_check.py --key TT-004 --docs-dir code-docs`)

   It reports requirements without a test, tests that name an unknown requirement, risks without a
   control, and missing approvals. Fix every gap. Do not judge the links by reading. Record review
   findings in `verification.md`.

10. **Document and review (gate G4).** Update the project docs that describe the behaviour
    (README, CLAUDE.md, this guide if the flow changed), regenerate the matrix with
    `make trace-matrix`, and draft the PR summary.
    The maintainer reviews this at G4, before the PR is created.

11. **Push and open the PR.** `git push` runs the pre-push hook (`make install-git-hooks` once): ruff,
    typecheck, the unit tests and the whole Playwright suite against the worktree's own stack. A failure
    stops the push. Once the PR exists, run `make evidence` from the laptop to post the screenshots as a
    PR comment, and look at them. Write the description with the `pr-description` template (Summary, Changes,
    How to test, Screenshots, Risks / Rollback, Related, Checklist) and link `code-docs/specs/TT-004/`. The
    maintainer approves the description before the PR is created. The PR title is a Conventional
    Commit: `fix:`, `feat:`, `feat!:`, `docs:`, `chore:`, `ci:`, `test:` or `refactor:`.

12. **CI.** `ci.yml` runs on every PR push, not on merges, and cancels an older run of the same PR. One
    quick job checks the PR title, runs the unit tests and works out which folders changed; the backend
    job (ruff, migrations on an empty database, `alembic check`, pytest against Postgres) and the
    frontend job (typecheck and build) run only when their folders changed. The browser tests are not
    in CI (ADR-0011): the pre-push hook and `make check` run them, and the evidence comment shows them.

13. **Squash-merge.** PRs are squash-merged. The PR title becomes the commit message, and it decides
    the release: `fix:` is a patch, `feat:` a minor, `feat!:` a major. `docs:`, `chore:`, `ci:`,
    `test:` and `refactor:` make no release.

14. **Release.** After a merge to `main`, `release.yml` works out the next version from the commits
    since the last tag. It bumps the version in `backend/pyproject.toml` and `frontend/package.json`,
    writes `CHANGELOG.md`, commits `chore(release): vX.Y.Z`, tags it and creates the GitHub release.
    Never edit the version or the changelog by hand.

15. **Migrate.** If the merged PR contained an Alembic migration, run `make migrate` straight away
    (or restart the api container). Until it runs, the dev API fails.

16. **Close the task.** Move TT-004 to Done, append the final rows to `log.md`, and remove the
    worktree with `git worktree remove` once its branch is merged.

## Gates at a glance

| Gate | Approves | Who |
|---|---|---|
| G1 | Scope | maintainer |
| G2 | Requirements and risk | maintainer |
| G3 | Design and tasks (Class A: together with G2) | maintainer |
| G4 | Docs, PR summary and verification, before the PR is created | maintainer |

Approval means an explicit yes from the maintainer in the conversation or the review, recorded as a
row in `log.md`. No one approves on another's behalf, and no name or signature is written into the
spec. Where a formal signature is needed, it lives in the QMS and `verification.md` only points to it.

## Rules that never bend

- No production code before the design gate.
- Every test traces to a requirement id, and it is seen failing before the code exists.
- Nothing is built outside `tasks.md`. A new idea goes to Ideas.
- No real personal data in fixtures, prompts, logs or commit messages. Use synthetic data.
- Accepted ADRs are never edited; a changed decision gets a new ADR that supersedes the old one.
- Diagrams are inline Graphviz in the markdown. No separate image or `.dot` files.
