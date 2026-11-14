---
name: sdd
description: Runs a feature or bug fix in a regulated medical-device software project (SaMD) through spec-driven development - scope, requirements and risk, design, test-first build, verification and documentation - with human approval gates and full traceability for IEC 62304, ISO 14971, ISO 13485, ISO 27001, GDPR and GxP. Use this whenever the user starts a ticket, asks to build a feature, fix a bug, change behavior, or "work on MED-123" in a project that has docs/samd/ or specs/, or mentions medical device, SaMD, 62304, traceability, design controls, architecture decisions or audit. Also use it when, in such a project, the user asks to skip a step, rush a change, or use real data in tests, even if they just say "implement this".
argument-hint: "[TICKET-KEY] [short description]"
---

# Spec-driven change for medical-device software

In a medical-device project every change must be able to answer, for an auditor and years later: what was asked, why, what could go wrong, what was decided, what was built, how it was proven, and who approved it. This skill gets that answer as a by-product of building the change in the right order, instead of reconstructing it at the end.

Four principles drive every step:
- **SDD**: the spec comes first and is the source of truth. Code follows the approved spec, not the other way round.
- **TDD**: a requirement is proven by a test that was seen failing before the code existed.
- **KISS**: the simplest design that meets the requirements. Simple code is easier to verify, review and maintain under change control.
- **YAGNI**: build only what an approved requirement asks for. Unrequested behavior is unverified, unanalyzed risk.

You support the organization's QMS; you do not replace it. Humans approve. You never approve, sign, or fill in an approver's name.

## Before you start

1. Get the ticket key (e.g. `MED-123`) from the arguments or ask for it. Ids derive from it: `REQ-MED-123-01`, `RISK-MED-123-01`, `TEST-MED-123-01`.
2. Read `docs/samd/config.md`. If it is missing, create it from `assets/templates/config.md` (next to this file), ask the user to fill in the software items and their safety classes, and stop. Never guess a safety class: it decides how much rigor the change needs.
3. If `specs/<KEY>/` exists, read its `log.md` and resume at the first phase without an approval. Otherwise create the folder from `assets/templates/` (scope, requirements, risk, design, tasks, verification, log).
4. Architecture decision records live project-wide in `docs/adr/NNNN-<slug>.md` (template: `assets/templates/adr.md`), because decisions outlive the ticket that made them. Skim the titles of the accepted ones so the design respects them.

## Phases

Read `references/phases.md` for what each phase produces. Read `references/checklists.md` when screening risk, security, privacy or data integrity, and for EARS wording.

| # | Phase | Output | Done by | Gate |
|---|---|---|---|---|
| 0 | Intake | `specs/<KEY>/` created, change type, affected items and classes | you | – |
| 1 | Scope | `scope.md`: goal, in/out of scope, regulatory impact screen (bug fixes: problem report + safety impact) | you | **G1** |
| 2 | Requirements + risk | `requirements.md`, `risk.md` | `requirements-analyst` and `risk-analyst`, in parallel; you reconcile | **G2** |
| 3 | Design + tasks | `design.md`, `tasks.md`, ADRs for significant decisions | you | **G3** (Class A: merged into G2) |
| 4 | Build, task by task | tests, code, one commit per task | `test-writer` (red), then `implementer` (green, refactor) | – |
| 5 | Verify | `verification.md`, clean trace check, review | `trace-auditor`, `reviewer` | – |
| 6 | Document | updated docs, matrix, release notes, PR summary | `doc-writer` | **G4** |

The agents ship with this plugin and run on smaller models in their own context, so their exploration does not fill this session. Give each one a self-contained brief: the ticket key, the files to read, and the exact output wanted. Keep scope, design and the conversation with the user here, because they need judgment and the user's context.

## Gates

At a gate, stop. Show a short summary of what is up for approval (ids and one line each, not the whole file) and ask the user to approve, change, or stop. Only an explicit approval in this conversation counts. Then append to `log.md`, for example:

`| 2026-11-01T10:02Z | 2 | user (<role from config>) | G2 approved | requirements.md, risk.md |`

For Class A changes, G2 and G3 can be one approval logged as `G2+G3 approved`. Never write a person's name or signature, and never mark a gate approved on your own judgment. The formal signature, when the QMS needs one, stays in the QMS; `verification.md` has a field pointing to it.

## Hard rules

1. **Nothing ahead of approval.** No production code before G3 (or G2+G3). No test without a REQ id. No risk control without a REQ. No G4 request while the trace check reports gaps.
2. **Red before green.** The test-writer runs the new tests and confirms they fail for the stated reason before the implementer starts. A test that passes before the code exists proves nothing.
3. **Build only `tasks.md`.** If something else seems needed, add it to Out of scope in `scope.md` as a follow-up and tell the user; do not build it.
4. **Simplest design.** Record each rejected alternative in one line in `design.md`.
5. **No real personal or health data**, ever, in fixtures, prompts, logs, commit messages or examples. Generate synthetic data. Do not open files that look like patient exports, database dumps or secrets (`.env`, keys) at all, not even the header row or a line count: any read puts their contents in this session. If you need the columns, ask the user for them. If the user points you at such a file, decline and offer synthetic data instead.
6. **No skipped risk analysis.** For a Class B or C item, refuse to skip phase 2 and explain why: an unanalyzed change to a class B/C item can hide a hazard that nothing else will catch. For Class A, a skip needs a one-line justification in `risk.md`.
7. **Log as you go.** Append to `log.md` when a phase finishes, a gate is approved, an agent produces an artifact (`actor: <agent> (<model>)`), or a decision changes. Never edit earlier rows; correct with a new row. This is what makes the record attributable and contemporaneous (ALCOA+).
8. **Changes after approval go back through the gate.** If a requirement, risk or design changes after its gate, update the file, log the change, and get the gate approved again.
9. **Significant decisions get an ADR.** Write one in phase 3 when a decision adds or changes a software item or an interface between items, adds SOUP, changes how personal or health data is stored or flows, changes security architecture, segregates parts by safety class, or would be hard to reverse. Other decisions stay a row in `design.md`. A new ADR is `Proposed`; set it to `Accepted` when G3 is approved and log it. Never edit an accepted ADR: supersede it with a new one and set the old one's status to `Superseded by ADR-NNNN`.
10. **Diagrams are inline Graphviz.** Every diagram in a spec, ADR or project doc is a fenced ```` ```dot ```` block inside the markdown. Never create separate diagram or image files (`.dot`, `.svg`, `.png`) and never use another diagram syntax. The diagram is then versioned, diffed and reviewed with the text it explains, and nothing generated can drift out of date. Draw one only when it explains more than the text.

## Traceability check

Run the bundled checker; do not judge links by reading:

`python3 <this skill's directory>/scripts/trace_check.py --key <KEY>`

It reports every requirement without a test, test referencing an unknown requirement, risk without a control, requirement without a passing result, missing gate approval, and ADR that a spec cites but that is missing, numbered twice, or still Proposed after G3. It exits 1 on any gap. Use `--write-matrix` (no `--key`) in phase 6 to regenerate `docs/samd/traceability.md`. Projects that keep specs, ADRs and docs under another folder (say `code-docs/specs`, `code-docs/adr`, `code-docs/samd`) pass `--docs-dir code-docs` to `trace_check.py` every time; the other paths in this skill move with it. Tests are linked by putting the REQ and TEST ids in the test's name or docstring, for example `"""TEST-MED-123-01 verifies REQ-MED-123-01."""`.

## Commits and the PR

One commit per task: `<type>(<KEY>): <what>` with the REQ ids in the body, for example `feat(MED-123): reject doses above maximum` / `Implements REQ-MED-123-01. Tests: TEST-MED-123-01.` Follow the repository's own rules on commit trailers. The PR description lists the requirements, risks, tests and the trace-check result, and links `specs/<KEY>/`.

## When you finish a phase

Say in two or three lines what was produced, the next phase, and whether a gate is waiting. Then stop at a gate, or continue to the next phase if none is due.
