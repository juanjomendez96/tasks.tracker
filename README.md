<p align="center">
  <img src="frontend/public/favicon.svg" width="72" height="72" alt="Tasks Tracker logo">
</p>

<h1 align="center">Tasks Tracker</h1>

<p align="center">
  A personal agentic Kanban: projects, boards, tasks, ideas and a log of your Claude sessions.<br>
  Claude reads and updates the board through MCP, and the UI refreshes live.
</p>

<p align="center">
  <a href="https://juanjomendez96.github.io/tasks.tracker/">Try the interactive demo</a><br>
  <a href="https://github.com/juanjomendez96/tasks.tracker/releases"><img alt="Releases" src="https://img.shields.io/badge/releases-GitHub-181717?logo=github&logoColor=white"></a>
  <img alt="FastAPI" src="https://img.shields.io/badge/FastAPI-backend-009688?logo=fastapi&logoColor=white">
  <img alt="React" src="https://img.shields.io/badge/React_19-frontend-149ECA?logo=react&logoColor=white">
  <img alt="PostgreSQL" src="https://img.shields.io/badge/PostgreSQL_17-database-4169E1?logo=postgresql&logoColor=white">
  <img alt="Docker" src="https://img.shields.io/badge/Docker-compose-2496ED?logo=docker&logoColor=white">
  <img alt="Tests" src="https://img.shields.io/badge/tests-pytest_%2B_Playwright-2E7D32">
  <a href="LICENSE"><img alt="License: MIT" src="https://img.shields.io/badge/license-MIT-blue"></a>
</p>

<p align="center">
  <picture>
    <source media="(prefers-color-scheme: dark)" srcset="code-docs/assets/board-dark.png">
    <img src="code-docs/assets/board-light.png" alt="A project board with columns, cards, tags and an assignee" width="900">
  </picture>
</p>

## What you get

<table>
  <tr>
    <td width="25%"><a href="code-docs/features/tasks.md"><img src="code-docs/assets/task-dialog.png" alt="The task dialog"></a><br><b>Tasks</b><br>Keys like <code>MER-006</code>, subtasks, links, output, pull requests. Every field is click to edit.</td>
    <td width="25%"><a href="code-docs/features/home.md"><img src="code-docs/assets/home.png" alt="Home"></a><br><b>Home</b><br>What needs attention, your tasks, numbers, ideas and Claude at a glance.</td>
    <td width="25%"><a href="code-docs/features/roadmap.md"><img src="code-docs/assets/roadmap.png" alt="The roadmap"></a><br><b>Roadmap</b><br>A timeline of dated tasks, blockers and milestones.</td>
    <td width="25%"><a href="code-docs/features/analytics.md"><img src="code-docs/assets/analytics.png" alt="Analytics"></a><br><b>Analytics</b><br>Every number opens the tasks behind it. Flow, forecasts, scheduled reports.</td>
  </tr>
  <tr>
    <td><a href="code-docs/features/ideas.md"><img src="code-docs/assets/ideas-board.png" alt="The ideas board"></a><br><b>Ideas</b><br>Capture, explore and turn ideas into tasks.</td>
    <td><a href="code-docs/features/canvas.md"><img src="code-docs/assets/canvas.png" alt="The canvas"></a><br><b>Canvas</b><br>Shared sticky notes that become ideas or tasks.</td>
    <td><a href="code-docs/features/claude-sessions.md"><img src="code-docs/assets/claude-sessions.png" alt="Claude sessions"></a><br><b>Claude sessions</b><br>Every Claude Code session and agent, linked to the tasks it touched.</td>
    <td><a href="code-docs/features/phones.md"><img src="code-docs/assets/phone-board.png" alt="The board on a phone"></a><br><b>On a phone</b><br>A layout of its own, with a column switcher.</td>
  </tr>
</table>

Also: [column rules](code-docs/features/column-rules.md), [search with ⌘K](code-docs/features/search.md),
[users and roles](code-docs/features/users-and-roles.md) with an authenticator on every account,
[custom fields and themes](code-docs/features/customisation.md), and a private
[personal project](code-docs/features/assignee-and-personal-projects.md) for each person.

## Quick start

You need Docker. Everything else runs in containers.

```sh
make up
```

The first run creates `.env` and prints the first admin's username and password **once**. Open
http://localhost:5173, sign in, and scan the QR code with an authenticator app. Save the ten recovery
codes. The API docs are at http://localhost:8000/docs and the MCP endpoint at http://localhost:8000/mcp.

Ports, a second stack, LAN access and recovering access are in
[Running the stack](code-docs/features/running-the-stack.md).

## Connect Claude Code

Claude Code signs in with a personal token, not a password.

1. Open **Password and sign-in** from the account menu and create a token.
2. Export it where Claude Code starts: `export TRACKER_API_TOKEN=tt_...`
3. Start Claude Code in this repository: [`.mcp.json`](.mcp.json) points it at the MCP endpoint.
4. Check the connection with `make doctor`.

Claude then acts as you, with your roles, and its changes show in the history as made by Claude. Sessions are
recorded by hooks. More in [Connect Claude Code](code-docs/features/connect-claude-code.md) and the
[list of MCP tools](code-docs/mcp-tools.md).

## Tech stack

| Part | Built with |
|---|---|
| API | FastAPI, async SQLAlchemy 2 with asyncpg, Alembic, the `mcp` SDK |
| Database | PostgreSQL 17 |
| UI | React 19, Vite, TypeScript, Tailwind v4, TanStack Query, dnd-kit, Radix, ECharts |
| Live updates | Server-Sent Events |
| Tests | pytest on a real Postgres, Playwright in the browser |
| Run | Docker Compose |

## Documentation

All the documentation is in [`code-docs/`](code-docs/README.md), which doubles as an
[Obsidian](https://obsidian.md) vault.

- [Index of every doc](code-docs/README.md)
- [Feature guides](code-docs/features/): what each area does and how the code does it
- [Architecture](code-docs/architecture.md), [data model](code-docs/data-model.md), [REST API](code-docs/api/rest.md), [MCP tools](code-docs/mcp-tools.md)
- [Module reference](code-docs/modules/): one page per backend service and frontend feature
- [Decisions (ADRs)](code-docs/adr/) and the [spec of each change](code-docs/specs/README.md)

## Contributing

Work is test first (TDD), simple (KISS) and only what is asked (YAGNI); see [AGENTS.md](AGENTS.md) and the
[development lifecycle](code-docs/samd/sdlc.md). Install the pre-push hook once with
`make install-git-hooks`: it runs the linters, the unit tests and the browser tests before every push.
`make check` runs everything. Checks run locally. Maintainers [prepare releases manually](code-docs/features/running-the-stack.md#manual-releases) from Conventional Commit PR titles.

## License

[MIT](LICENSE). Copyright (c) 2026 Juanjo Méndez.
