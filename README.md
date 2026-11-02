# Tasks Tracker

Tasks Tracker is a personal agentic Kanban: projects with several boards, tasks, detailed ideas, and a
log of your Claude sessions. Claude reads and updates the board through an MCP server, and the UI
refreshes live as changes land.

![The board of a project, with subtasks](docs/images/board-with-subtasks.png)

![The task dialog](docs/images/task-dialog.png)

![The idea dialog](docs/images/idea-dialog.png)

## Quick start

You need Docker. Everything else runs in containers.

1. Copy the settings file and pick a token (`make up` copies it for you if it is missing):

   ```sh
   cp .env.example .env
   ```

   Change `TRACKER_TOKEN` in `.env` before using this for real. The same token protects the REST API
   and MCP.

2. Build and start the stack (database, API and web UI):

   ```sh
   make up
   ```

3. Open the board at http://localhost:5173. On a fresh install a first project called **Inbox** is created.

4. Connect Claude Code (see [Connect Claude Code](#connect-claude-code)).

Other useful URLs:

- Board: http://localhost:5173
- API docs: http://localhost:8000/docs
- MCP endpoint: http://localhost:8000/mcp

## Use it from another device on your home network

LAN access is off by default: the UI only listens on this machine. The shared token is built into the
frontend, so anyone who can open the UI can use the app. Enable it **only on a trusted network** until
login exists (TT-007), and never expose it to the internet.

1. Set `BIND_ADDRESS=0.0.0.0` in `.env` and run `make up`. The API and database stay on `127.0.0.1`.
2. Run `make lan-url` and open the printed address (`http://<mac-name>.local:5173` or the Wi-Fi IP)
   from your phone, tablet or laptop on the same Wi-Fi.
3. If macOS asks, allow incoming connections for Docker in the firewall.
4. For daily phone use prefer the production build on port 8080:
   `docker compose -f docker-compose.yml -f docker-compose.prod.yml up --build -d`.

## Connect Claude Code

The repository includes a [`.mcp.json`](.mcp.json) that points Claude Code at the MCP endpoint. It reads
the token from the `TRACKER_TOKEN` environment variable (falling back to `change-me`), so export the same
value that is in `.env`. Or add the server by hand:

```sh
claude mcp add --transport http tasks-tracker http://localhost:8000/mcp \
  --header "Authorization: Bearer $(grep TRACKER_TOKEN .env | cut -d= -f2)"
```

Then ask Claude things like "show me the board for inbox", "start a session for this work and create a
task for the bug we just found", or run the `plan_next_steps` prompt.

The full list of tools, with their arguments, is in [docs/mcp-tools.md](docs/mcp-tools.md). In short:

- Projects and boards: `list_projects`, `get_board`, `create_project`, `update_project`,
  `list_boards`, `create_board`, `add_column`, `update_column`
- Customisation: `define_field` (custom task fields), `set_tag_color`
- Tasks: `search_tasks`, `get_task`, `create_task`, `update_task`, `move_task` (also across boards),
  `add_pull_request`, `link_tasks`, `unlink_tasks`, `add_comment` (`create_task` takes `parent` to make a subtask)
- Ideas: `add_idea`, `update_idea`, `list_ideas`, `promote_idea` (onto a board, one task or several)
- Sessions: `start_session`, `log_session_note`, `link_task_to_session`, `end_session`

`board` arguments default to the project's first board. Deleting projects, boards, columns and fields is
only possible in the UI.

## Features

### Projects and boards

A project holds several boards, and every board has its own columns and saved views. Open a project's
gear icon (**Project settings**) to change it:

- **Boards**: add, rename, recolour, reorder. Deleting a board moves its tasks to another board, or
  deletes them with it if you choose. A project always keeps at least one board.
- **Delete project** (bottom of the page): removes everything in it. You type the project name to confirm.
- **Columns** of each board: rename, recolour, reorder by dragging, WIP limits, "counts as done".
- **Custom fields** shared by all boards of the project: text, number, choice, date, checkbox, link.
- **Tag colours** and **priority colours**, and the project's **accent colour**.
- **Key**: the prefix of the project's task keys (see below).

### Task keys

Each task has a key such as `TT-001`. It is the project's key plus a number that counts per project,
across all its boards. Set the key in the project's settings. Claude and the search box accept keys too.

### The task dialog

A task opens in one dialog with no edit mode. Click the title, a badge (column, priority, due date,
tags), the description, the output or any other part and change it in place. Every change is saved at
once and shows up in the task's **history** on the right, together with who created it and its pull
requests.

Besides the description, a task has:

- **Output**: what the work produced, in markdown.
- **Pull requests**: links, shown as `owner/repo#12`.
- **Linked tasks**: relates to, blocks / is blocked by, causes / is caused by, duplicates and follows up,
  between any two tasks of the same project. You link once and the other task shows the inverse. A task
  whose blocker is not in a done column gets a red **Blocked** badge.

Cards show indicators for pull requests, links and output.

### Subtasks

A task can have subtasks (one level). Each one is a task in its own right: its own key, card (marked
with its parent's key), priority, due date, tags, description, output, pull requests, links and comments.
The parent's card shows `done/total`, and its dialog lists the subtasks with the same facts a card shows,
and a small form to add one.

### Comments

Each task has a comment thread (markdown, from you or from Claude). It is a good place for what a Claude
session found out or decided, with the session id.

### Ideas

Ideas belong to a project and capture the problem, expected outcome, impact and effort (1-5) and links.
A new idea only asks for a title and a project. It then opens in the same large dialog as a task, where
you click any part (title, problem, outcome, notes, status, scores, tags, links) to change it in place.

- **Make tasks** puts an idea on a board of its project as one task, or splits it into several.
- **Quick wins first** sorts high impact / low effort to the top.

### Views and filters

On a board, the filter bar (search, priority, tags, who created it, due date, your own fields) can be
saved as a **view** that appears as a tab. A filtered board is linkable, because its filters live in the
URL.

### Claude sessions

Claude registers its sessions with `start_session`, logs progress with `log_session_note`, links the
tasks it worked on with `link_task_to_session`, and closes the session with `end_session`.

### Customisation

Pick **Soft studio**, **Night shift** or **Drafting table**, and light or dark mode, in the sidebar.

The sidebar collapses to a narrow rail of icons with the button next to the app name, and remembers
that choice. On a phone it starts collapsed, opens over the page and closes again after you pick a page.

Everything visual is a CSS variable in [`frontend/src/theme.css`](frontend/src/theme.css) (colours, radius,
fonts, card density, lane width). The UI components in [`frontend/src/components/ui`](frontend/src/components/ui)
are plain code you own.

## Development

- `make test`: backend tests (pytest) against a real Postgres.
- `make fmt`: format the backend code with ruff.
- `make logs`: follow the containers' logs.
- `make shell-db`: open a `psql` shell on the database.
- `python3 -m unittest discover -s tests`: the release tooling tests. They use only the standard library
  and run on the host without Docker.
- `make e2e`: the browser tests (see below).

Production-like run: `docker compose -f docker-compose.yml -f docker-compose.prod.yml up --build -d`
(UI on :8080). The token is baked into the built frontend, so this is for single-user/local use.

### Browser tests and PR evidence

[`e2e/`](e2e) holds [Playwright](https://playwright.dev) tests that drive the real UI of the running
stack (`make up` first). Each test creates its own throwaway project through the API and deletes it
afterwards, so your data is untouched. A crashed run is cleaned up at the start of the next one.

```bash
make e2e-install   # once: npm packages and the Chromium build
make e2e           # run the tests; screenshots land in e2e/evidence/ (git-ignored)
make evidence      # run them, then attach the screenshots to this branch's PR
```

A test saves a screenshot with `evidence(page, "task-dialog-read-only")`. `make evidence` (and the
`e2e` CI job, on every PR from this repository) runs [`scripts/publish_evidence.py`](scripts/publish_evidence.py).
It pushes the PNGs to the `pr-evidence` branch under `pr-<number>/<commit>/` and creates or updates one
PR comment that shows them, so the PR reviewer sees what the UI looked like at that commit. Set
`E2E_BASE_URL` / `TRACKER_TOKEN` to point the tests at another instance. The browser runs on the host;
only the app is in Docker.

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

## Documentation

- [docs/architecture.md](docs/architecture.md): containers, ports, backend layering, how a change reaches
  the UI, authentication and the MCP mount.
- [docs/data-model.md](docs/data-model.md): the entities, how they relate, task keys, subtasks and links.
- [docs/mcp-tools.md](docs/mcp-tools.md): every MCP tool with its arguments.
- [docs/samd/sdlc.md](docs/samd/sdlc.md): the SDLC guide. It is written on another branch, so this link
  resolves once that branch is merged.
- [AGENTS.md](AGENTS.md): working agreements (TDD, KISS, YAGNI, definition of done).
- [CLAUDE.md](CLAUDE.md): project facts and conventions for Claude Code.
