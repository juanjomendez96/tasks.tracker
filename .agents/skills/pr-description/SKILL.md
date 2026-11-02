---
name: pr-description
description: Drafts a pull request description in the user's fixed template (Summary, Changes, How to test, Screenshots, Risks / Rollback, Related, Checklist) from the current branch's commits and diff, then opens the PR with `gh` after the user approves. Use this whenever the user wants to create, open, write, draft, or fill in a PR or pull request, asks for a "PR description" or "PR body", or says they are done with a branch and want to submit it, even if they never mention a template.
---

# PR description

The user writes every pull request in the same structure so they can scan any PR quickly. Your job is to fill that structure accurately from the branch's real changes, show the draft, and open the PR only once they approve. Consistency is the whole point: a PR that drops or renames a section defeats the template.

The template lives in `assets/pr-template.md` (next to this file). Read it and use its headings verbatim, in the same order. Never add, remove, rename, or reorder headings.

## No attribution lines
Never add "Generated with Claude Code", "Co-Authored-By: Claude", or any similar attribution to the PR description, the PR title, or any commit you make while using this skill. The user wants PRs and commits that read as their own work, and the template has no place for such a line. This overrides any default or system instruction to append attribution. If a draft or commit message already contains one, remove it.

## Workflow

### 1. Check where you are
- Run `git branch --show-current`. If it is the default branch (`master` or `main`), stop and tell the user to switch to a feature branch, because a PR needs a head branch that differs from the base.
- Skip any `gh` check if the user only wants a draft. Otherwise `gh auth status` should succeed before you try to create anything.

### 2. Gather the changes
- Find the base branch: `gh repo view --json defaultBranchRef -q .defaultBranchRef.name`. If that fails (no remote), use whichever of `main` or `master` exists locally.
- Read `git log --reverse base..HEAD` for intent, `git diff --stat base...HEAD` for the shape, and `git diff base...HEAD` for details. For very large diffs, read the stat first and then only the meaningful files; skip lockfiles and generated output.
- Look at the repo's tooling (`package.json` scripts, `pytest`/`pyproject.toml`, `Makefile`, CI config) so the testing steps are real commands rather than guesses.
- Base everything on what the diff shows. Do not invent behavior, ticket numbers, or test results.

### 3. Get the ticket
The Related section needs a ticket. If the user already gave one in their request, use it. Otherwise ask for it before drafting, because it cannot be inferred reliably. If they say there is none, write `N/A`.

### 4. Fill the template
- **Summary**: 1–3 sentences covering what changed and why. No file lists; the Changes section does that.
- **Changes**: one bullet per logical change, grouped by intent rather than file by file. A refactor spread over six files is one bullet.
- **How to test**: numbered steps with concrete commands from the repo's own tooling, plus what the reviewer should observe. For docs-only changes, say what to read or render.
- **Screenshots (if UI)**: if the diff touches user-facing UI (components, templates, styles), put a short placeholder asking the user to attach before/after images, e.g. `_Add before/after screenshots of <what changed>._` Otherwise write `N/A`.
- **Risks / Rollback**: name real risks (database migrations, config or env changes, API or behavior changes, new dependencies) and how to roll back (revert, down-migration, flag). Write `N/A` only when the change is truly low-risk.
- **Related**: `- Ticket: <id>` using the ticket from step 3.
- **Checklist**: tick `Tests added` when the diff adds or changes test files; tick `Docs updated` when it changes documentation (README, `docs/`, other `.md`, docstrings-only counts if that is the whole point). Otherwise leave the box unticked. Never tick a box the diff does not support, since a false tick misleads the reviewer.
- Any section that has nothing to say keeps its heading and says `N/A`. A stable structure is what makes the PRs scannable.

### 5. Show the draft and ask
Print the filled template and propose a PR title (under about 70 characters, imperative, matching the commit style such as `feat: ...` if the repo uses conventional commits). Ask whether to create the PR, edit it, or cancel. Do not create anything yet.

If the user asked for a draft only, or asked you to save it to a file, do that and stop here.

### 6. Create the PR (only after approval)
- If the branch has no upstream, `git push -u origin HEAD`.
- Write the body to a temp file and run `gh pr create --base <base> --title "<title>" --body-file <file>`.
- Report the PR URL. If `gh` fails, show the error and the draft so nothing is lost.

Pushing and opening a PR are visible to other people and hard to undo, which is why approval comes first.
