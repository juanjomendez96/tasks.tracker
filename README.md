# Tasks Tracker

A personal agentic Kanban: projects with several boards, tasks, detailed ideas, and a log of your
Claude sessions.
Claude reads and updates the board through an MCP server; the UI refreshes live.

## Run

```sh
make up          # creates .env, builds and starts db + api + web
```

- Board: http://localhost:5173
- API docs: http://localhost:8000/docs
- MCP endpoint: http://localhost:8000/mcp

Change `TRACKER_TOKEN` in `.env` before using this for real. The same token protects the REST API and MCP.

## Connect Claude Code

```sh
claude mcp add --transport http tasks-tracker http://localhost:8000/mcp \
  --header "Authorization: Bearer $(grep TRACKER_TOKEN .env | cut -d= -f2)"
```

Then ask Claude things like "show me the board for inbox", "start a session for this work and
create a task for the bug we just found", or run the `plan_next_steps` prompt.

Tools:
- Projects and boards: `list_projects`, `get_board`, `create_project`, `update_project`,
  `list_boards`, `create_board`, `add_column`, `update_column`
- Customisation: `define_field` (custom task fields), `set_tag_color`
- Tasks: `search_tasks`, `get_task`, `create_task`, `update_task`, `move_task` (also across boards),
  `add_pull_request`, `link_tasks`, `unlink_tasks`, `add_comment` (`create_task` takes `parent` to make a subtask)
- Ideas: `add_idea`, `update_idea`, `list_ideas`, `promote_idea` (onto a board, one task or several)
- Sessions: `start_session`, `log_session_note`, `link_task_to_session`, `end_session`

`board` arguments default to the project's first board. Deleting projects, boards, columns and fields is
only possible in the UI.

## Make it yours

Open a project's gear icon (**Project settings**) to change, per project:
- **Boards**: add, rename, recolour, reorder; deleting one moves its tasks to another board, or deletes them with it if you choose. A project always keeps at least one board.
- **Delete project** (bottom of the page): removes everything in it; you type the project name to confirm.
- **Columns** of each board: rename, recolour, reorder by dragging, WIP limits, "counts as done".
- **Custom fields** shared by all boards of the project: text, number, choice, date, checkbox, link.
- **Tag colours** and **priority colours**, and the project's **accent colour**.

On a board, the filter bar (search, priority, tags, who created it, due date, your own fields)
can be saved as a **view** that appears as a tab. Pick **Soft studio / Night shift / Drafting
table** and light/dark mode in the sidebar.

**Ideas** belong to a project and capture the problem, expected outcome, impact and effort
(1-5) and links. A new idea only asks for a title and a project; it then opens in the same large
dialog as a task, where you click any part (title, problem, outcome, notes, status, scores, tags,
links) to change it in place. "Make tasks" puts an idea on a board of its project as one task, or
splits it into several; "Quick wins first" sorts high impact / low effort to the top.

**Tasks** have a key such as `TT-001`: the project's key plus a number that counts per project, across
all its boards (set the key in the project's settings; Claude and the search box accept it too). A task
opens in one dialog with no edit mode: click the title, a badge (column, priority, due date, tags), the
description, the output or any other part and change it in place; every change is saved at once and
shows up in the task's **history** on the right, together with who created it and its pull requests.
Besides the description a task has an **Output** (what the work produced, in markdown), **Pull
requests** (links, shown as `owner/repo#12`) and **linked tasks**: relates to, blocks / is blocked by,
causes / is caused by, duplicates and follows up, between any two tasks of the same project. You link
once and the other task shows the inverse. A task whose blocker is not in a done column gets a red
**Blocked** badge, and cards show indicators for pull requests, links and output. Claude can read and
write all of it (`get_task`, `add_pull_request`, `link_tasks`, `add_comment`, all taking a key like `TT-001`).
A task can have **subtasks** (one level). Each one is a task in its own right: its own key, card (marked with its parent's key), priority, due date, tags, description, output, pull requests, links and comments. The parent's card shows `done/total`, and its dialog lists the subtasks with the same facts a card shows and a small form to add one.
Each task also has a **comment thread** (markdown, from you or from Claude): a good place for what a Claude
session found out or decided, with the session id.

Everything visual is a CSS variable in `frontend/src/theme.css` (colours, radius, fonts, card
density, lane width). The UI components in `frontend/src/components/ui` are plain code you own.

## CI and releases

| Workflow | Runs on | What it does |
|---|---|---|
| [`ci.yml`](.github/workflows/ci.yml) | every PR and push to `main` | unit tests for the version logic; backend: ruff, migrations applied to an empty database plus `alembic check`, pytest against Postgres; frontend: typecheck and build; end-to-end browser tests with Playwright; and a check that the PR title is a Conventional Commit |
| [`release.yml`](.github/workflows/release.yml) | push to `main` | works out the next version, updates the version in `backend/pyproject.toml` and `frontend/package.json` (and its lockfile), adds the release entry to [`CHANGELOG.md`](CHANGELOG.md), commits `chore(release): vX.Y.Z`, creates the `vX.Y.Z` tag and a GitHub release with the same notes |

Versioning follows Conventional Commits since the last `v*` tag. The highest bump wins:

| Commit type | Bump |
|---|---|
| `fix:` | patch (`0.0.1` to `0.0.2`) |
| `feat:` | minor (`0.0.2` to `0.1.0`) |
| `feat!:`, any type with `!`, or a `BREAKING CHANGE:` footer | major |
| `docs:`, `chore:`, `test:`, `ci:`, `refactor:` | no release |

With no tag yet the base is `0.0.0`, so the first `fix:` releases `v0.0.1` and the first `feat:`
`v0.1.0`. Use squash merges with a Conventional Commit PR title, because the title becomes the commit
that decides the bump. The scripts live in [`scripts/`](scripts) (`next_version.py`, `changelog.py`,
`set_version.py`) and are covered by the tests in [`tests/`](tests); run them with
`python3 -m unittest discover -s tests`. See what the next release would be with
`python3 scripts/next_version.py`. Do not edit `CHANGELOG.md` or the version fields by hand.

The release commit is pushed straight to `main` by the workflow, so branch protection on `main` must
allow GitHub Actions to push.

## Browser tests and PR evidence

[`e2e/`](e2e) holds [Playwright](https://playwright.dev) tests that drive the real UI of the running
stack (`make up` first). Each test creates its own throwaway project through the API and deletes it
afterwards, so your data is untouched; a crashed run is cleaned up at the start of the next one.

```bash
make e2e-install   # once: npm packages and the Chromium build
make e2e           # run the tests; screenshots land in e2e/evidence/ (git-ignored)
make evidence      # run them, then attach the screenshots to this branch's PR
```

A test saves a screenshot with `evidence(page, "task-dialog-read-only")`. `make evidence` (and the
`e2e` CI job, on every PR from this repository) runs [`scripts/publish_evidence.py`](scripts/publish_evidence.py):
it pushes the PNGs to the `pr-evidence` branch under `pr-<number>/<commit>/` and creates or updates one
PR comment that shows them, so the PR reviewer sees what the UI looked like at that commit. Set
`E2E_BASE_URL` / `TRACKER_TOKEN` to point the tests at another instance. The browser runs on the host;
only the app is in Docker.

## Develop

`make test` (pytest against a real Postgres), `make fmt`, `make logs`, `make shell-db`.
Production-like run: `docker compose -f docker-compose.yml -f docker-compose.prod.yml up --build -d`
(UI on :8080). The token is baked into the built frontend, so this is for single-user/local use.
