---
title: "Verification: TT-034"
summary: "Which test verified which requirement of TT-034, with commit, date and result."
type: "spec"
status: "done"
tags: ["spec", "tt-034"]
aliases: ["TT-034"]
related: []
updated: 2026-11-06
---

# Verification: TT-034

_One row per test run that counts as evidence. Result is `pass` or `fail`. Record the commit the run was made on._

Red first: on 31b62d6's parent the new unittests failed for the stated reasons (literal host ports in
the compose files, `init_env.main` without ports, Makefile without E2E URLs, `.mcp.json` with a literal
URL); the default-ports test passed before and after, as the baseline it pins.
Second stack: `tt-033-035` on 6173/9000/6432 (prod 9080) ran next to the maintainer's `taskstracker` stack
on 5173/8000/5432 (`docker ps`); sign-in, live updates and every e2e test ran against it;
`TRACKER_API_URL=http://localhost:9000 python3 scripts/doctor.py` with a token of that stack: API reachable,
token accepted.

Full suite on c6f4553 (2026-11-06): `make check` on stack `tt-033-035` (pytest 430 passed; ruff; alembic check; typecheck and build; unittest 105 OK; Playwright 141 passed). The pre-push hook itself (`.githooks/pre-push`, fed the refs git would
send for this branch) also ran stack, lint, typecheck, unit and e2e on 1523ddd: exit 0, Playwright 140 passed.

| Test | Requirement | Command | Commit | Date | Result |
|---|---|---|---|---|---|
| TEST-TT-034-01 | REQ-TT-034-01 | `python3 -m unittest discover -s tests` (105 OK; also inside `make check`) | c6f4553 | 2026-11-06 | pass |
| TEST-TT-034-02 | REQ-TT-034-02 | `python3 -m unittest discover -s tests` (105 OK; also inside `make check`) | c6f4553 | 2026-11-06 | pass |
| TEST-TT-034-03 | REQ-TT-034-03 | `python3 -m unittest discover -s tests` (105 OK; also inside `make check`) | c6f4553 | 2026-11-06 | pass |
| TEST-TT-034-04 | REQ-TT-034-04 | `python3 -m unittest discover -s tests` (105 OK; also inside `make check`) | c6f4553 | 2026-11-06 | pass |
| TEST-TT-034-05 | REQ-TT-034-05 | `python3 -m unittest discover -s tests` (105 OK; also inside `make check`) | c6f4553 | 2026-11-06 | pass |
| TEST-TT-034-06 | REQ-TT-034-06 | `make e2e` inside `make check` (141 passed, ports 6173/9000) + `make doctor` against port 9000 | c6f4553 | 2026-11-06 | pass |

## Independent review
Self-review by the building agent; no independent reviewer ran. Findings:
- `tests/test_init_env.py` built a regex with `[[]`, which raised a FutureWarning on Python 3.9. Resolved: `re.escape` (027c270).
- The first full e2e run on the second stack (during TT-034) had 3 timing failures (canvas 300 notes, roadmap 500 tasks, task dialog) while backend tests and a second Playwright run used the same machine. Resolved: not a defect; every later run without overlap passed (140 and 141).
- Claude Code's `/mcp` against port 9000 was not tried from a live Claude session (the agent cannot restart Claude Code); the `${VAR:-default}` expansion is documented by Claude Code and `tests/test_mcp_json.py` pins the string.

## Release review (G4)
- **Approved by (role):** <filled in by a human>
- **Signature / QMS record:** <reference to the signed record in the QMS; never filled in by Claude>
