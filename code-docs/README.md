---
title: "Documentation index"
summary: "The home note of the code-docs vault: a map of every guide, reference, decision and spec, for people and for LLMs that search the vault."
type: "index"
tags: ["index", "home"]
aliases: ["code-docs", "docs index", "home"]
related: ["[[architecture]]", "[[data-model]]", "[[mcp-tools]]", "[[rest]]", "[[sdlc]]"]
updated: 2026-12-30
---

# Documentation index

This folder is an [Obsidian](https://obsidian.md) vault: open `code-docs/` as a vault. Every file starts with
frontmatter (`title`, `summary`, `type`, `tags`, `aliases`, `related`, `updated`, and `source` or `status`
where they apply), so a person or an LLM can find a page by its summary before reading it. Links in the text
are plain relative Markdown links, so GitHub shows them too; `related` holds Obsidian `[[wikilinks]]`.
`code-docs/.obsidian/` is git-ignored: use your own settings.

The picture of the whole app is in the [README](../README.md). Start with the
[architecture](architecture.md) and the [data model](data-model.md); then read the feature guide of the area
you are changing.

## How the pieces relate

```dot
digraph docs_map {
  graph [fontname="Helvetica,Arial,sans-serif" fontsize=12 bgcolor="transparent" pad=0.3 nodesep=0.5 ranksep=0.6 rankdir=LR];
  node  [fontname="Helvetica,Arial,sans-serif" fontsize=11 shape=box style="rounded,filled" fillcolor="#F5F7FA" color="#94A3B8" fontcolor="#1F2937" penwidth=1.2 margin="0.2,0.1"];
  edge  [fontname="Helvetica,Arial,sans-serif" fontsize=10 color="#64748B" fontcolor="#475569" arrowsize=0.7 penwidth=1.1];

  readme  [label="README\nlanding page"];
  arch    [label="Architecture\nData model" color="#4F46E5" fillcolor="#E0E7FF" penwidth=1.6];
  feature [label="Feature guides\nwhat and how"];
  module  [label="Module pages\none per service or folder"];
  rest    [label="REST and MCP\nreference"];
  adr     [label="ADRs\nwhy"];
  spec    [label="Specs\nper change"];

  readme -> arch -> feature -> module;
  feature -> rest;
  feature -> adr [style=dashed];
  adr -> spec [style=dashed];
}
```

## Architecture and reference

| Page | What it covers |
|---|---|
| [Architecture](architecture.md) | Three containers and one database: how the API, the MCP server and the UI fit together, how a change reaches the screen over SSE, how authentication and sessions work, and the analytics, roadmap and canvas read paths. |
| [Data model](data-model.md) | Every entity and how they relate: projects, boards, columns, tasks, ideas, comments, links, canvas, sessions, accounts and memberships, plus roles, task keys, subtasks, milestones and column rules. |
| [MCP tools](mcp-tools.md) | Every MCP tool Claude can call, with its arguments, grouped by area, plus the connection, roles, resources and prompts, deletes, and what is deliberately not in MCP. |
| [REST API reference](api/rest.md) | Every REST route of the API, generated from the OpenAPI document: method, path, parameters, request body and response, grouped by router. |
| [Diagram style](diagram-style.md) | The shared style for every Graphviz diagram in these docs: palette, base header, node roles and rules, so all diagrams look like one family. |

## Feature guides

| Page | What it covers |
|---|---|
| [Analytics and reports](features/analytics.md) | Project-admin KPIs where every number is the length of a list you can open, plus flow, blockers, forecasts, People, CSV export and scheduled reports. |
| [Assignee and personal projects](features/assignee-and-personal-projects.md) | One assignee per task, who must be able to write on the board, and a private Personal project for every person that nobody else can see. |
| [Canvas](features/canvas.md) | A shared sticky-note area per project with groups, note comments and one-click turning of a note into an idea or a task. |
| [Claude sessions](features/claude-sessions.md) | A log of Claude Code sessions and their background agents, recorded by hooks, linked to the tasks Claude touched, with status computed from activity. |
| [Column rules](features/column-rules.md) | Per-board conditions a task must meet to enter a column (19 rules, all off by default, nobody can override), edited as a draft and saved once with a recorded diff. |
| [Comments and mentions](features/comments-and-mentions.md) | A markdown comment thread per task (and per canvas note), written by people or Claude, with @username mentions that notify the person in the app. |
| [Connect Claude Code](features/connect-claude-code.md) | How Claude Code reaches the board: a personal token, the MCP endpoint, the session hooks, background agents in worktrees, and the groups of MCP tools. |
| [Customisation](features/customisation.md) | Custom fields for tasks and ideas, tag colours, project accent and priority colours, and per-account theme and mode. |
| [Home](features/home.md) | The landing page after sign-in: needs-attention tiles, My tasks, My projects, My numbers, Ideas and Claude, and Recent activity, all about the signed-in person. |
| [Ideas](features/ideas.md) | Ideas belong to a project, have an inventor and a status, show as a list or a status board, and are promoted onto a board as one task or several. |
| [Images and drafts](features/images-and-drafts.md) | Images pasted or uploaded into tasks and ideas (checked, stripped of metadata and access-controlled) and drafts of unsaved text kept in the browser and told apart from saved text. |
| [Landing page](features/landing-page.md) | A static, interactive page in site/ (mini board, scripted Claude session, the app's themes, feature tour, quick start), built with make site and ready for any static host. |
| [On a phone](features/phones.md) | Below 768px the app has a top bar instead of the rail, one lane per screen with a column switcher, a move picker on each card and full-screen dialogs. |
| [Projects and boards](features/projects-and-boards.md) | Projects hold several boards of columns and tasks, with saved views, settings, members and a header that picks the board; this is how they are stored, who may change them and where the code lives. |
| [Roadmap and milestones](features/roadmap.md) | A read-only timeline of dated tasks by board lane, with blocking arrows and milestones, covering every dated task; milestones are project-admin only. |
| [Running the stack](features/running-the-stack.md) | Quick start with make up, host ports and second stacks, LAN access, recovering access, and how checks, browser tests, evidence and manual releases work. |
| [Search and jump](features/search.md) | The command palette (Cmd/Ctrl+K) that finds tasks and ideas on the server and boards, projects and pages on the client. |
| [Subtasks and linked tasks](features/subtasks-and-links.md) | One level of subtasks under a task, and typed links between tasks of one project (blocks, caused by, relates to) that mark a task as blocked. |
| [Tasks and the task dialog](features/tasks.md) | Tasks with keys like TT-001, priority, dates, tags, output, pull requests and a click-to-edit dialog where every change is one PATCH and one history row. |
| [Users and roles](features/users-and-roles.md) | Accounts with password plus authenticator sign-in, application roles, per-project roles and board overrides, personal tokens and security events. |
| [Views and filters](features/views-and-filters.md) | Client-side board filters kept in the URL, and saved views that store the same filter object as tabs on a board. |

## Module reference: backend services

| Page | What it covers |
|---|---|
| [services/activity.py](modules/svc-activity.md) | Reading the audit trail |
| [services/analytics.py](modules/svc-analytics.md) | KPIs of a project, read from tasks and the activity log (nothing is written). |
| [services/audit.py](modules/svc-audit.md) | Security events (sign-ins, lockouts, role changes...) in the same append-only activity log. |
| [services/auth.py](modules/svc-auth.md) | Sign-in |
| [services/boards.py](modules/svc-boards.md) | Boards (a project has several) and their columns. |
| [services/canvas.py](modules/svc-canvas.md) | The canvas of a project |
| [services/clock.py](modules/svc-clock.md) | `now()`, so a test can freeze the time (`frozen_clock`) and everything that depends on the date is exact. |
| [services/column_rules.py](modules/svc-column_rules.md) | Column rules (TT-056, ADR-0014) |
| [services/comments.py](modules/svc-comments.md) | Comments on tasks and on canvas notes (a comment belongs to exactly one of them). |
| [services/common.py](modules/svc-common.md) | One helper, `apply_changes` |
| [services/crypto.py](modules/svc-crypto.md) | Authenticated encryption (AES-GCM) for secrets kept in the database, and token hashing. |
| [services/dates.py](modules/svc-dates.md) | Plan dates (a task's start and due date, a milestone's target) stay between 1900 and 2199 (TT-073). |
| [services/errors.py](modules/svc-errors.md) | The exceptions services raise |
| [services/events.py](modules/svc-events.md) | In-process pub/sub feeding the SSE endpoint, and the activity log. |
| [services/export.py](modules/svc-export.md) | Analytics lists as CSV (TT-022) |
| [services/fields.py](modules/svc-fields.md) | Custom task fields |
| [services/forecast.py](modules/svc-forecast.md) | Forecasts of when open work is done (TT-021) |
| [services/home.py](modules/svc-home.md) | Home (TT-064) |
| [services/ideas.py](modules/svc-ideas.md) | Ideas always belong to a project and are promoted onto a board as one task or several. |
| [services/images.py](modules/svc-images.md) | Images of tasks and ideas (TT-071, ADR-0018, ADR-0019). |
| [services/links.py](modules/svc-links.md) | Typed links between tasks of one project. |
| [services/memberships.py](modules/svc-memberships.md) | Who belongs to a project (admin, editor, reviewer, auditor) and the per-board overrides. |
| [services/milestones.py](modules/svc-milestones.md) | Milestones of a project |
| [services/my_work.py](modules/svc-my_work.md) | My work (TT-041, read only) |
| [services/notifications.py](modules/svc-notifications.md) | In-app notifications (TT-059, ADR-0015) |
| [services/passwords.py](modules/svc-passwords.md) | Argon2id password hashing. |
| [services/people.py](modules/svc-people.md) | Per-person figures for the Analytics People tab (TT-024). |
| [services/permissions.py](modules/svc-permissions.md) | The only place that decides who may do what. |
| [services/preferences.py](modules/svc-preferences.md) | A person's own display preferences (TT-040) |
| [services/principal.py](modules/svc-principal.md) | The `Principal` dataclass every service takes as its second argument |
| [services/projects.py](modules/svc-projects.md) | Projects, their slugs and keys (`TT-` style key derived from the name), default columns, the personal project of a person (`ensure_personal`, made on first use) and the access list. |
| [services/reports.py](modules/svc-reports.md) | Scheduled analytics reports (TT-023, ADR-0008). |
| [services/roadmap.py](modules/svc-roadmap.md) | The roadmap of a project |
| [services/scheduler.py](modules/svc-scheduler.md) | The report runner (TT-023, ADR-0008) |
| [services/search.py](modules/svc-search.md) | The ⌘K search (TT-046, read only) |
| [services/session_links.py](modules/svc-session_links.md) | Link the tasks Claude touches to the Claude session they were touched in (TT-025, D3). |
| [services/sessions.py](modules/svc-sessions.md) | The sessions service. |
| [services/tags.py](modules/svc-tags.md) | Tag colours. |
| [services/tasks.py](modules/svc-tasks.md) | The task itself |
| [services/tokens.py](modules/svc-tokens.md) | Personal API tokens |
| [services/totp.py](modules/svc-totp.md) | TOTP (RFC 6238) helpers |
| [services/usernames.py](modules/svc-usernames.md) | Username spelling, kept apart so `auth` and `users` need not import each other. |
| [services/users.py](modules/svc-users.md) | Accounts |
| [services/views.py](modules/svc-views.md) | Saved views |

## Module reference: frontend features

| Page | What it covers |
|---|---|
| [features/admin](modules/ui-admin.md) | Users and roles pages: the Users list and its panel, the Access matrix (people by projects), shared access helpers and the Security events page. |
| [features/analytics](modules/ui-analytics.md) | The Analytics page and its tabs (Overview, Dates, Flow, Blockers, People, Reports), the KPI tiles, the ECharts wrapper, drill-down lists, the CSV export menu, the forecast and the print and report pages. |
| [features/auth](modules/ui-auth.md) | Sign-in (password, then authenticator or recovery code, with enrolment), the forced password change, the account's Security page with personal tokens, and the notice before a session ends. |
| [features/board](modules/ui-board.md) | The board and the parts of the task and idea dialogs: lanes and cards with drag and drop, column options and rules, the filter bar, the click-to-edit controls (`Inline.tsx`), subtasks, links, comments with mentions, images and drafts. |
| [features/canvas](modules/ui-canvas.md) | The project canvas: sticky notes and groups you pan and zoom, dragged with pointer events, with note comments and the turn into an idea or task. |
| [features/home](modules/ui-home.md) | Home: the greeting, Needs attention tiles, My tasks (grouped and folded), My projects, My numbers, Ideas and Claude, and Recent activity. |
| [features/ideas](modules/ui-ideas.md) | The Ideas list and status board, the idea dialog, the new idea and promote dialogs, and the status badge logic shared by all of them. |
| [features/me](modules/ui-me.md) | One redirect: `/me/personal` opens the person's personal project, made on first use. |
| [features/projects](modules/ui-projects.md) | The app frame around a project: the sidebar, the project layout with its header and board menu, the new-project dialog, the account menu, the notifications bell and the command palette (search). |
| [features/roadmap](modules/ui-roadmap.md) | The Roadmap page: a timeline drawn as one ECharts custom series, the rail of rows, the unscheduled and idea panels, and the milestones editor. |
| [features/sessions](modules/ui-sessions.md) | The Sessions page: Claude Code sessions with their background agents nested and foldable, and the notes and tasks of each. |
| [features/settings](modules/ui-settings.md) | Project settings: general, boards, columns, rules, fields, tags, members and project activity. |

## Decisions (ADRs)

| Page | What it covers |
|---|---|
| [ADR-0001: Record architecture decisions](adr/0001-record-architecture-decisions.md) | We will record each architecturally significant decision as an ADR in code-docs/adr/, numbered in order and named NNNN-<slug>.md, using the template in .agents/skills/sdd/assets/templates/adr.md. An ADR states the context, the. |
| [ADR-0002: Adopt spec-driven development for changes](adr/0002-adopt-spec-driven-development.md) | We will run each change through the spec-driven flow in code-docs/samd/sdlc.md. Each task with a key (for example TT-004) gets a folder code-docs/specs/TT-004/ with scope, requirements, risk, design, tasks, verification and a log. Requirement,. |
| [ADR-0003: Authenticate with cookie sessions for the UI and personal tokens for MCP and the API](adr/0003-authenticate-with-sessions-and-personal-tokens.md) | We will sign people in with a password and then a one-time TOTP code, or a recovery code. A successful sign-in creates a row in the sessions table. The browser holds a random value in the ttsession cookie, which is HttpOnly and. |
| [ADR-0004: Authorize with two role levels enforced in services](adr/0004-authorize-with-two-role-levels.md) | We will store the application role (admin, user or auditor) on the user. We will store project roles (admin, editor, reviewer, auditor) as memberships, and board roles (editor, reviewer, auditor) as optional overrides of the. |
| [ADR-0005: Adopt argon2-cffi, pyotp, segno and cryptography](adr/0005-adopt-argon2-pyotp-segno-and-cryptography.md) | We will add four runtime dependencies, pinned exactly in backend/pyproject.toml (the project has no lock file): |
| [ADR-0006: Use Apache ECharts for charts](adr/0006-use-apache-echarts-for-charts.md) | We will use Apache ECharts at the exact version 6.1.0 ("echarts": "6.1.0" in frontend/package.json, no range). The version was released on 2026-05-19, more than two weeks before this change. |
| [ADR-0007: Comments attach to a task or a note](adr/0007-comments-attach-to-a-task-or-a-note.md) | We will keep one comments table for both targets. Column taskid becomes nullable, and a new nullable column noteid points at notes.id with ON DELETE CASCADE. A check constraint ckcommentsonetarget ((taskid IS NULL) <> (noteid IS. |
| [ADR-0008: Run scheduled reports inside the api](adr/0008-run-scheduled-reports-inside-the-api.md) | We will run a background asyncio task, started and cancelled in the FastAPI lifespan, that calls scheduler.tick(db, clock.now()) every 60 seconds. Due work is stored in the database: each schedule has a nextdueat, and each run. |
| [ADR-0009: Capture Claude Code sessions with hooks](adr/0009-capture-claude-code-sessions-with-hooks.md) | We will add a stdlib-only script, scripts/claudesessionhook.py, run by Claude Code hooks (SessionStart, SessionEnd, Stop) configured in the checked-in .claude/settings.json. It calls the tracker's REST API with the person's. |
| [ADR-0010: Use the Radix dropdown menu for menus](adr/0010-use-radix-dropdown-menu.md) | We will add @radix-ui/react-dropdown-menu at the exact version 2.2.1 (no range), released on 2026-10-12, more than two weeks before this change. A thin wrapper frontend/src/components/ui/dropdown-menu.tsx (shadcn style, tokens. |
| [ADR-0011: Run browser tests locally before push, not in CI](adr/0011-run-browser-tests-locally-before-push.md) | We will run the Playwright suite on the developer's machine, before every push, through a versioned pre-push hook (.githooks/pre-push → scripts/prepush.py, installed with make install-git-hooks), against the checkout's own. |
| [ADR-0012: Personal projects are visible only to their owner](adr/0012-personal-projects-are-visible-only-to-their-owner.md) | A project with personalownerid set is that person's personal project (at most one each, a unique column). permissions.projectrole checks it first: the owner is its project admin, and nobody else has any role there, whatever. |
| [ADR-0013: Run the test suites in parallel](adr/0013-run-test-suites-in-parallel.md) | We will run the backend tests with pytest-xdist (a new dev-only dependency), on -n auto workers capped at 4 through addopts, each worker with its own database trackertestgw<N> built from the models. We will run the Playwright. |
| [ADR-0014: Column rules are set per board and nobody can override them](adr/0014-column-rules-per-board-no-override.md) | We store a board's rules as one JSONB value on the board (boards.rules, {rule: {columns, value}}), validated on every save against the board's columns, the project's fields and the roles. One service, services/columnrules.py,. |
| [ADR-0015: Notifications are one table, delivered as per-user live events](adr/0015-notifications-one-table-per-user-events.md) | We will store notifications in one notifications table (recipient, kind, actor and channel, optional task and comment, created and read times), written by one service, services/notifications.py, inside the transaction of the. |
| [ADR-0016: Idea fields share the project's field definitions](adr/0016-idea-fields-share-field-definitions.md) | We keep one table of definitions (fielddefinitions) and add appliesto (tasks, ideas, both, default tasks), and we store an idea's values in a new JSONB column ideas.fields, validated and merged by the same functions as a task's.. |
| [ADR-0017: Drafts of tasks and ideas live in the browser, per person](adr/0017-drafts-live-in-the-browser.md) | We keep drafts in guarded localStorage under tt.drafts.<username>, as a per-person view preference like collapsed columns and Home's folded groups: not on the server, not in the URL. One pure module (lib/drafts.ts) owns the. |
| [ADR-0018: Store images on a volume, with a metadata table](adr/0018-store-images-on-a-volume-with-a-metadata-table.md) | - Files live on a named Docker volume, images, mounted at /data/images in the api container (TRACKERIMAGESDIR), in both the development and the production compose files. - Each file is named by its row's random UUID. Nothing the. |
| [ADR-0019: Adopt Pillow to check and re-encode images](adr/0019-adopt-pillow-to-check-and-re-encode-images.md) | We add one runtime dependency, pinned exactly in backend/pyproject.toml: |
| [ADR-0020: The landing page is a separate static package in site/](adr/0020-the-landing-page-is-a-separate-static-package.md) | The landing page is its own Vite package with relative paths and no outside requests; its tests live in e2e/site; hosting is decided later. |
| [ADR-0021: Publish the landing page with stable releases](adr/0021-publish-the-landing-page-with-stable-releases.md) | Build and deploy the tagged static site on GitHub Pages when a stable release is published. |

## Process and specs

| Page | What it covers |
|---|---|
| [Software development lifecycle](samd/sdlc.md) | How a change moves from an idea to a release: the spec-driven flow, its gates G1 to G4, the spec folder, the pre-push checks, the PR and the release. |
| [SaMD project configuration](samd/config.md) | The SaMD project configuration read by the SDD skill: product, intended use, regulatory context and software items with their safety class. |
| [Traceability matrix](samd/traceability.md) | The generated matrix from requirement to risk, test and result for every change; regenerated by make trace-matrix, never edited by hand. |
| [Specs](specs/README.md) | How the spec folder of each change is laid out, and how requirement, risk and test ids are built. |

## Specs

One folder per change under [specs](specs/README.md), named by its task key (for example `specs/TT-056/`),
each with scope, requirements, risk, design, tasks, verification and log. Find one by its key in `aliases`.
