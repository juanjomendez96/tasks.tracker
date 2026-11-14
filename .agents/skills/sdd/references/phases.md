# Phases in detail

Each phase lists what to produce, how rigor scales with the IEC 62304 safety class, and what to log. The class of a change is the highest class of the software items it touches (from `docs/samd/config.md`). Projects with another layout run `trace_check.py` with `--docs-dir <folder>`; the paths below then sit under that folder.

| Rigor | Class A | Class B | Class C |
|---|---|---|---|
| Risk analysis | Screen; justify any skip | Full | Full, each software unit |
| Design | A few lines; G2+G3 merged | Item and interface level | Down to software units and their interfaces |
| Tests | Requirement level | Requirement level + integration | Plus unit-level verification of every unit touched |
| Independent review | Recommended | Required | Required, and required before G4 |

## 0. Intake
- Ticket key, change type (feature, or bug fix = IEC 62304 problem resolution), one-line description.
- Map the change to software items using the paths in `config.md`. If a touched path matches no item, ask the user which item it belongs to.
- Create `specs/<KEY>/` from the templates. Log: `| <ts> | 0 | claude (<model>) | intake | specs/<KEY>/ |`.

## 1. Scope (G1)
- Fill `scope.md`. Out of scope is not optional: name the tempting extras explicitly, since that is where YAGNI is enforced.
- Bug fix: fill the problem report (observed, expected, reproduction) and the safety impact. If the defect could have caused harm, say so plainly; the organization may need to open a CAPA or vigilance assessment, which is the user's call, not yours.
- Answer every row of the regulatory impact screen. Each "yes" becomes input to phase 2.
- Gate G1.

## 2. Requirements and risk (G2)
- Brief the `requirements-analyst` and `risk-analyst` in parallel with the path to `scope.md`, `docs/samd/config.md` and the ticket key. They return drafts; you write the files.
- Reconcile: every risk control becomes a requirement (`Source: RISK-<KEY>-NN`), and every requirement is testable. Remove requirements nobody asked for (YAGNI).
- Run `trace_check.py --key <KEY>`. At this point "no test" and "no passing result" gaps are expected; "risk has no control" and "control not defined" are not.
- Gate G2. Show the requirement ids with titles and each risk with its control.

## 3. Design and tasks (G3)
- Fill `design.md` at the depth for the class. Prefer the existing structure of the code; a new abstraction needs a requirement that demands it.
- List SOUP changes. A new third-party dependency needs a reason, a version, and a line in `risk.md` if it can affect a requirement.
- For each architecturally significant decision (rule 9 in SKILL.md), write `docs/adr/NNNN-<slug>.md` from the ADR template with status `Proposed`, using the next free number. Link its requirements and risks, list rejected alternatives in one line each, and reference it in the ADR column of `design.md`.
- Diagrams, if any, are inline ```` ```dot ```` blocks in `design.md` or the ADR: software items as nodes with their safety class, interfaces as edges. No image or `.dot` files.
- Split the work into tasks in `tasks.md`, each with its requirement and test ids. A task is one red-green-refactor cycle and one commit.
- Gate G3 (Class A: already approved with G2). Show the ADRs with the design. On approval, set each of this change's ADRs to `Accepted` and log it.

## 4. Build (task by task)
For each task in order:
1. Brief the `test-writer`: the task row, the requirement text and acceptance criteria, the test command from `config.md`. It writes the tests, runs them, and returns the failure output. Check that they fail for the stated reason (an assertion about the missing behavior, not an import or syntax error). Log it.
2. Brief the `implementer`: the task, the failing test paths, and the design section. It writes the minimal code to pass, runs the whole suite, refactors with tests green, and returns the diff summary. Check it changed no test files (`git diff --stat`). Log it.
3. Commit the task (see SKILL.md) and mark it `done` in `tasks.md`.

Bug fixes start with a regression test that reproduces the reported problem and fails on the current code.

If a test cannot be written for a requirement, the requirement is not testable: go back to phase 2, fix the requirement, and re-approve G2.

## 5. Verify
- Run the full test suite with the command from `config.md` and record one row per TEST id in `verification.md` with the commit SHA and date.
- Brief the `trace-auditor` to run `trace_check.py --key <KEY>` and summarize. Fix every gap before moving on.
- Brief the `reviewer` with the base branch, `specs/<KEY>/` and the diff. Record findings and their resolution in `verification.md`. Class B/C: required.

## 6. Document and release review (G4)
- Brief the `doc-writer`: regenerate the matrix (`trace_check.py --write-matrix`), update affected project docs (architecture, SOUP list, user-facing docs or instructions for use, API docs) with any diagrams as inline `dot` blocks, mark superseded ADRs, and draft release notes for the change.
- Draft the PR description: summary, requirements, risks and controls, tests and the trace-check result, docs updated, link to `specs/<KEY>/`.
- Gate G4. Leave the signature field in `verification.md` for the human approver.
