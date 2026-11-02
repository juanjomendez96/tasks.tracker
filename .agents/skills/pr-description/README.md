# pr-description: evaluation

Evaluation of the `pr-description` skill, run with the skill-creator workflow.


The skill is evaluated with the skill-creator workflow. The five cases live in
[`evals/`](evals/). Each has a
`setup.sh` that builds a throwaway git repo (a `master` branch plus a feature branch), a `prompt.md`, a `case.yaml`
and one grader file per assertion. Each case ran once with the skill and once without it (a plain "write the PR
description" request), and every output was graded against 7 assertions.

Cases: a pytest-tested backend feature, a UI restyle, a docs-only change, a database migration, and a four-commit refactor.

Every case checks the same three things (exact headings in order, `- Ticket: ABC-123` in Related, Summary of at most
3 sentences with no file names) plus four checks specific to the diff: checklist ticks, Screenshots handling, Risks /
Rollback content, and the How to test or Changes content.

## Results (iteration 1)

| Case | With skill | Without skill |
|---|---|---|
| backend-feature-with-tests | 7/7 | 2/7 |
| ui-component-change | 7/7 | 1/7 |
| docs-only-change | 7/7 | 2/7 |
| db-migration-risk | 7/7 | 3/7 |
| multi-commit-refactor | 7/7 | 2/7 |
| **Total** | **35/35 (100%)** | **10/35 (29%)** |

| Metric | With skill | Without skill |
|---|---|---|
| Mean pass rate | 100% ± 0% | 29% ± 10% |
| Mean time | 18.6 s | 15.5 s |
| Mean tokens | 34,005 | 31,871 |

The skill costs about 3 seconds and 2,000 tokens more per run.

## How to read these numbers

- **The baseline cannot know your template.** Without the skill, Claude invents its own sections ("Notes for
  reviewers", "Testing", "Type of change"), and every baseline run missed the headings, the `- Ticket:` line and the
  Screenshots section. Those failures are expected. They show the skill is needed, not that Claude writes poor PRs.
- **The content was already good without the skill.** The baseline caught the migration's duplicate-email and
  write-lock risks, and spotted a real broken import in the refactor branch. What the skill adds is the structure
  and the diff-driven checklist, not extra insight. The with-skill runs found the same issues.
- **There is no headroom.** 35/35 means this suite can't show regressions inside the skill. Harder cases would help:
  no test directory, a very large diff, a missing ticket, and a branch that is already on `master`.

## Not covered by the evals

- Asking for the ticket interactively. The prompts supplied `ABC-123` up front.
- The approval gate and `gh pr create`. The prompts forbade creating the PR and the fixtures have no remote.
- Base-branch detection through `gh`. The fixtures have no remote, so the skill used local `master`.

## Known issues found

- With-skill output was inconsistent about the title: one run put a `**Title:**` line above the first heading and the
  others left the title out. `SKILL.md` does not say where the title belongs. Candidate fix: give the title in the
  reply, not in the body.
- The `multi-commit-refactor` fixture has an unintended bug (a macOS `sed` left `fmt` calls in two files). Both
  configurations noticed and reported it, so it did not favour either side. It should be fixed in the fixture.
- Assertions that only say a box "is not ticked" pass vacuously when a run has no checklist at all. This gave the
  baseline 2 of its 10 points (`ui-component-change`, `db-migration-risk`).

## Re-running

Each case's `setup.sh` builds its repo in the current directory:

```bash
mkdir /tmp/try && cd /tmp/try
bash <path>/evals/db-migration-risk/setup.sh
```

Then run the prompt from that case's `prompt.md`, with and without the skill, and grade against its `graders/`.
With Claude Code 2.1.269 or later, `claude plugin eval` can run the same case folders from the skill directory.
These are billed model runs.

## Where results are kept

Raw eval output (run outputs, gradings, benchmark files, the viewer data) is never committed. Write it under
the repo-level `tmp/` folder, which is gitignored, for example `tmp/pr-description-workspace/iteration-N/`.
This README is the only committed record of the results, so update the tables above after each iteration.
