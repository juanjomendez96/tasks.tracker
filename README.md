# Tasks Tracker

Tasks Tracker is a personal agentic Kanban: projects with several boards, tasks, detailed ideas, and a
log of your Claude sessions. Claude reads and updates the board through an MCP server, and the UI
refreshes live as changes land.

![The board of a project, with subtasks](docs/images/board-with-subtasks.png)

![The task dialog](docs/images/task-dialog.png)

![The idea dialog](docs/images/idea-dialog.png)

## Quick start

You need Docker. Everything else runs in containers.

1. Build and start the stack (database, API and web UI):

   ```sh
   make up
   ```

   The first run creates `.env` from [`.env.example`](.env.example). It fills in two secrets: a key
   that encrypts the authenticator secrets (`TRACKER_SECRET_KEY`), and a password for the first admin
   account (`TRACKER_ADMIN_PASSWORD`). The first run prints the admin username and password **once**.
   Later runs keep `.env` as it is and print nothing. `.env` is git-ignored.

2. Open the board at http://localhost:5173 and sign in with the admin username and the password from
   step 1. On a fresh install a first project called **Inbox** is created.

3. Set up the second factor. Each account signs in with its password and a six-digit code from an
   authenticator app (Aegis, 1Password, Google Authenticator or similar). Because
   `TRACKER_ADMIN_TOTP_SECRET` is empty, the sign-in page shows a QR code after the password step. Scan
   it, enter the code, and **save the ten recovery codes** that appear. They are shown once, and each
   one signs you in once if the phone is lost.

   To add the account before the first sign-in, use your own base32 secret. Copy `.env.example` to `.env`
   and fill in `TRACKER_SECRET_KEY`, `TRACKER_ADMIN_PASSWORD` and `TRACKER_ADMIN_TOTP_SECRET` before the
   first `make up`: `make up` generates the two secrets only when it creates `.env`, and the admin is created
   the first time the API starts. Then run `make admin-qr` to print the QR code. The first sign-in then asks
   only for a code.

4. Create a personal token for Claude (see [Connect Claude Code](#connect-claude-code)).

5. Invite the other people who will use the app (see [Users and roles](#users-and-roles)).

Other useful URLs (with the default ports):

- Board: http://localhost:5173
- API docs: http://localhost:8000/docs
- MCP endpoint: http://localhost:8000/mcp

## Ports and a second stack

The host ports are set in `.env`: `WEB_PORT` (5173), `API_PORT` (8000), `DB_PORT` (5432) and
`WEB_PROD_PORT` (8080, the production build). Only the side on this machine changes; inside Docker the
containers keep 5173, 8000 and 5432. The API and the database stay on `127.0.0.1`. `CORS_ORIGINS` and
`TRACKER_PUBLIC_URL` must name the UI's port: `make up` sets them when it creates `.env`, and you change
them by hand if you change `WEB_PORT` later.

To run a second stack next to the first (for example in a git worktree), give it its own project name
and ports before its first `make up`, which writes them into that checkout's `.env`:

```sh
COMPOSE_PROJECT_NAME=tt-042 WEB_PORT=6173 API_PORT=9000 DB_PORT=6432 WEB_PROD_PORT=9080 make up
```

Later `make` and `docker compose` commands in that checkout use them; `make e2e` tests that stack. Claude
Code and `make doctor` reach it with `TRACKER_API_URL=http://localhost:9000` (and a token made on that
stack): `.mcp.json` reads `${TRACKER_API_URL:-http://localhost:8000}/mcp`.

## Use it from another device on your home network

LAN access is off by default: the UI only listens on this machine. Turn it on **only on a trusted home
network**, and never expose the app to the internet. Sign-in works over plain HTTP, so on that network
the session cookie travels unencrypted. The cookie is marked `Secure` only when the page is served over
HTTPS, and this repository has no TLS setup.

1. Set `BIND_ADDRESS=0.0.0.0` in `.env` and run `make up`. The API and database stay on `127.0.0.1`.
2. Run `make lan-url` and open the printed address (`http://<mac-name>.local:5173` or the Wi-Fi IP,
   with your `WEB_PORT`)
   from your phone, tablet or laptop on the same Wi-Fi.
3. If macOS asks, allow incoming connections for Docker in the firewall.
   Copy buttons work there too: over plain HTTP the browser has no Clipboard API, so the app falls back
   to the older copy command, and if even that is blocked it says so and selects the text for Ctrl+C / ⌘C.
4. For daily phone use prefer the production build on port 8080 (`WEB_PROD_PORT`):
   `docker compose -f docker-compose.yml -f docker-compose.prod.yml up --build -d`.

Over Tailscale the dev UI also answers at `http://juanjos-macbook-pro.tailbf18c1.ts.net:5173`, with the
same `BIND_ADDRESS=0.0.0.0`. Vite refuses any other host name; add one to `allowedHosts` in
`frontend/vite.config.ts` and rebuild the web container (`make up`), since the config is part of the image.

## Connect Claude Code

Claude Code signs in with a personal API token, not with a password. Create one once:

1. Sign in, open **Password and sign-in** from the menu on your name (`/settings/security`) and create a token under **Personal API tokens**.
   The token is shown once. Copy it.
2. In the shell that starts Claude Code (for example in your shell profile), export it:

   ```sh
   export TRACKER_API_TOKEN=tt_...
   ```

The repository includes a [`.mcp.json`](.mcp.json) that points Claude Code at the MCP endpoint
(`${TRACKER_API_URL:-http://localhost:8000}/mcp`, so set `TRACKER_API_URL` when the API is on another
port) and sends `Authorization: Bearer ${TRACKER_API_TOKEN}`. Claude then acts as you, with your roles on each project.
Its changes appear in the history as made by Claude for you. The same file also lists a `chartdb` server
(a local ChartDB MCP, `${CHARTDB_MCP_URL:-http://127.0.0.1:8420/mcp}`), unrelated to the tracker. To add
the tracker's server by hand instead:

```sh
claude mcp add --transport http tasks-tracker http://localhost:8000/mcp \
  --header "Authorization: Bearer $TRACKER_API_TOKEN"
```

Revoke a token on the same page when you stop using it. A revoked token stops working at once.

3. Restart Claude Code from that shell, then check the connection:

   ```sh
   make doctor
   ```

   It says whether the token is set and accepted, whether the API answers, and whether the session hooks
   are configured, and how to fix each one. It never prints the token.

**Sessions are recorded automatically.** The repository's `.claude/settings.json` runs
`scripts/claude_session_hook.py` when a Claude Code session starts, stops and ends. With the same token it
records the session under Claude Code's own session id (the one `claude --resume` takes), with the folder,
git branch and commit, model and transcript path (never the transcript's content). The project comes from
[`.tasks-tracker.json`](.tasks-tracker.json). Claude is told the id, so its notes and summary land on the
right session. The hook never slows Claude down or stops it: it gives up after 2 seconds and writes why to
`~/.claude/tasks-tracker-hook.log` (without the token).

**Background agents and worktrees.** A background agent that a session starts (often in a git worktree of
its own) is recorded as its own session under the one that started it, with its agent type and the
worktree, branch and commit where it finished; its final message is never sent. In a worktree the project
is read from the main repository's `.tasks-tracker.json` when the branch has none. A worktree of a branch
older than these hooks has no `.claude/settings.json` hooks at all, so also run, once:

```sh
make install-user-hooks
```

It adds the same hook to `~/.claude/settings.json` (a backup is written first, everything else is kept,
and running it again changes nothing). That copy does nothing outside a repository with
`.tasks-tracker.json`, and nothing where the project's own hook runs, so no session is recorded twice.
`make doctor` says whether it is installed.

Then ask Claude things like "show me the board for inbox", "create a task for the bug we just found",
or run the `plan_next_steps` prompt.

The full list of tools, with their arguments, is in [docs/mcp-tools.md](docs/mcp-tools.md). In short:

- Projects and boards: `list_projects`, `get_board`, `create_project`, `update_project`,
  `get_project_activity`, `list_boards`, `create_board`, `update_board`, `reorder_boards`,
  `delete_board`, `add_column`, `update_column`, `reorder_columns`, `delete_column`
- Saved views: `list_views`, `create_view`, `update_view`, `delete_view`
- Customisation: `define_field`, `list_fields`, `update_field`, `delete_field` (custom task fields),
  `list_tags`, `set_tag_color`, `clear_tag_color`
- Tasks: `search_tasks`, `get_task`, `create_task`, `update_task`, `delete_task`, `move_task` (also
  across boards), `get_task_history`, `list_task_sessions`, `add_pull_request`, `link_tasks`,
  `unlink_tasks`, `add_comment`, `delete_comment` (`create_task` and `update_task` take `parent` for
  subtasks, and `start_date` and `due_date`; an `@username` in a comment notifies that person)
- Home and my work: `get_home` (what is on my plate), `list_my_tasks`, `list_notifications` (read
  only: who mentioned me, where and when)
- Ideas: `add_idea`, `update_idea`, `get_idea`, `delete_idea`, `list_ideas`, `promote_idea` (onto a
  board, one task or several)
- Sessions: `start_session`, `log_session_note`, `link_task_to_session`, `end_session`,
  `list_sessions`, `get_session`
- Analytics (project admins only, except People): `get_kpis`, `get_flow`, `get_blockers`,
  `get_forecast`, `get_milestone_forecasts`, `get_people`, `get_kpi_tasks`, `export_analytics_csv`
- Scheduled reports (project admins only): `list_report_schedules`, `create_report_schedule`,
  `update_report_schedule`, `delete_report_schedule`, `run_report_schedule`, `list_report_runs`,
  `get_report_run`, `get_report_file`. A webhook URL can only be set in the UI.
- Roadmap and milestones (project admins only): `get_roadmap`, `create_milestone`,
  `list_milestones`, `update_milestone`, `delete_milestone`. Setting a task's milestone needs
  project admin.
- Canvas: `list_notes`, `get_canvas`, `add_note`, `update_note`, `delete_note`, `note_to_idea`,
  `note_to_task`, `create_note_group`, `update_note_group`, `delete_note_group`,
  `list_note_comments`, `add_note_comment` (see [Canvas](#canvas))

`board` arguments default to the project's first board. Deleting a board, column or field through MCP
needs `confirm=true` and never drops tasks silently. Deleting a project, and everything about users,
security, members and access, is only possible in the UI.

## Features

### Users and roles

Every person has an account with a username and a password. There is no email address anywhere. Each
sign-in needs the password and a code from the person's authenticator app.

Application roles, set by an application admin on the **Users** page:

- **Admin**: manages accounts, creates projects and reads the security events. An admin has no access to
  a project unless it is given a project role.
- **User**: works in the projects it is a member of.
- **Auditor**: reads every project (except other people's personal boards) and the security events, and
  changes nothing. No membership is needed.

Project roles, set by a project admin under the project's **Members** settings (pick a person from the
list), or by an application admin from the **Users** page:

- **Admin**: everything in the project, including members, boards, columns, custom fields and tag colours.
- **Editor**: creates and changes tasks, ideas and links, and works with Claude sessions.
- **Reviewer**: reads, and comments on tasks.
- **Auditor**: reads only.

A project admin can also give someone a different role on one board: editor, reviewer or auditor. That
role replaces the project role on that board only. Boards have no admin role; project admins run them.

Rules that follow from these:

- Only application admins create projects. The first project admin is optional: it is filled in with
  you, and an empty field creates a project with no members yet.
- An application admin sees the content only of the projects it is a member of, but manages who has
  access to every project from the **Users** page. Giving itself a role there opens the
  project, and the grant is a security event like any other.
- A project you cannot see does not exist for you: the app answers "not found".
- A disabled account cannot sign in, and its sessions end at once. Enabling it gives everything back.
- Removing someone from the application is a second step, after disabling: **Remove** (in the person's
  panel on the Users page) takes them out of every project and board. The account itself stays, so tasks,
  comments and history keep the name; enabling it later gives no project back.
- Nobody can disable or remove their own account, and the last enabled application admin stays. The
  screens grey these actions out and say why.
- A project may have no project admin: its last admin can be demoted or removed, or leave, after a
  confirmation that says so. The Users page's **Access** view marks such a project **No admin**, and
  application admins give it one there.

The **Users** page lists everyone with their role, status and projects. Search by name, and turn on **Show
removed** to see removed accounts. Click a person to open their panel: application role, password and
authenticator resets, disable or enable, their role in each project, **Add to projects** (several at once),
and remove. The **Access** view shows people by projects with a role picker in each cell.

### Projects and boards

A project holds several boards, and every board has its own columns and saved views. The board menu at
the start of the project header shows the current board; open it (click, or Enter / Arrow Down from the
keyboard) to switch to any board of the project, in board order. Project admins also find **New board**
there. Ideas, Canvas, Roadmap and Analytics are the tabs next to it. Open a project's gear icon
(**Project settings**) to change it:

- **Boards**: add, rename, recolour, reorder. Deleting a board moves its tasks to another board, or
  deletes them with it if you choose. A project always keeps at least one board.
- **Delete project** (bottom of the page): removes everything in it. You type the project name to confirm.
- **Columns** of each board: rename, recolour, reorder by dragging, WIP limits, "counts as done". Project
  admins can also do this on the board itself: click a column's name to rename it, use its options button
  (colour, WIP limit, counts as done, move left or right, delete) and **Add column** after the last one.
  Deleting a column asks where its tasks go; no task is ever deleted. Others see the board without these
  controls.
- **Rules** of each board: conditions a task must meet to enter a column (see Column rules below).
- **Custom fields** shared by all boards of the project: text, number, choice, date, checkbox, link. Each
  one applies to **Tasks**, **Ideas** or **Tasks and ideas** (set when you add it and changeable on its row;
  narrowing or deleting one asks first and removes its values where it no longer applies).
- **Tag colours** and **priority colours**, and the project's **accent colour**.
- **Key**: the prefix of the project's task keys (see below).

On a board, the « button in a column header collapses that column to a narrow strip that keeps its name,
task count, done tick and WIP warning; » expands it again. You can still drop a card on a collapsed
column. Collapsing is your own view: it is remembered per board in your browser, and nobody else's board
changes.

### Column rules

Each board can have **column rules**: conditions a task must meet before it can move into a column, for
example an output before Done, an assignee before In Progress, or "Done only from Review". All 19 rules are
off by default. Project admins turn them on in **Settings → Rules** (tick the columns a rule applies to and
set its value) or from a column's options on the board (a switch per rule for that column).

Changes are a draft until you click **Save** (TT-067): the editor marks "Unsaved changes", **Discard** goes
back to the saved rules, and leaving the page or closing the column options asks first. Save lists every
difference in plain words ("Turn on Description (at least 20 characters) for Todo, In Progress", "Assignee:
add In Progress", "Turn off Hard limit on Review") and applies them at once, as one entry in the project's
activity; **Recent rule changes** under the editor shows the latest ones with who and when. If someone else
saves the rules while you edit, the editor says so and lets you reload.

A rule applies only to the columns it ticks, so a task can reach a later column by skipping a ruled one.
Settings → Rules says what each rule asks ("A task must have an assignee to enter Todo, In Progress"),
warns when a later column can be reached that way ("Tasks can still reach In Progress, Review and Done
without an assignee by skipping Todo"), and its **From … on** picker ticks a column and every column after
it (for the 13 rules about the task itself).

| Rule | A task entering the column needs |
|---|---|
| Output, Assignee, Milestone, Pull request, Comment | that thing |
| Description | a description, optionally of a minimum length |
| Dates | a due date, a start date, or both |
| Priority | a priority other than the default (medium) |
| Tag | a tag, or one of the listed tags |
| Custom fields | a value in each listed field |
| Not blocked | no open task blocking it |
| Subtasks done | every subtask in a done column |
| Parent not done | a parent that is not in a done column |
| Allowed from | to come from one of the listed columns (a new task comes from nowhere) |
| No reopening | (on the columns it may not leave) to stay there |
| Hard limit | room under the column's WIP limit, which then refuses instead of warning |
| Per-person limit | an assignee with fewer than N tasks in the column |
| Roles | to be moved by one of the listed project roles |
| Not the assignee | to be moved by someone other than its assignee |

Every way into a column is checked: dragging, the phone and Home's My tasks pickers, creating a task in the
column, moving it to another board, the REST API and Claude. A refused move names every unmet rule ("Can't
move TT-031 to Done: add an output; close its 2 open subtasks"). **Nobody can override a rule**, not an
application admin, a project admin or Claude: to get past one, turn it off. Tasks already in a column
stay. While you drag a card, every column it may not enter shows **Not allowed** with the reasons and
refuses the drop; on a phone, the card's column picker marks those columns. Claude sees the rules and the
refused columns in `get_board` but cannot change them.

### Assignee, Personal board and Home

A task can be assigned to one person: in the task dialog, pick **Assignee** among the board's editors and
admins (or **Unassigned**). The card shows their initials, and the history says who assigned whom. Someone
who later loses access stays assigned, marked **no access**. On a board, the **Assignee** filter shows
tasks assigned to you, to nobody, or to a username in the URL (`?assignee=ana.garcia`), and can be saved
as a view.

Each person has a **Personal** board (sidebar → **Personal**) for private to-dos. Nobody else can see it,
not even application admins or auditors. It has no members and cannot be deleted; you manage its columns,
fields and tags as its project admin. Claude reaches it with `project: "personal"`.

**Home** (`/`, sidebar → **Home**, first in Workspace) shows all of your work at a glance. It greets you
with today's date and has **New personal task** and **New idea** at the top right. Then, from top to
bottom:

- **Needs attention**: five tiles with how many of your open tasks are overdue, due today, due this week,
  in progress or blocked. Click a tile to see only those tasks below (the link keeps it); click it again
  to see everything.
- **My tasks**: every task assigned to you on a board you can see, plus your personal tasks, one row each
  (priority, key, title, due date, assignee and the column on the right), grouped by project and board or
  by due date (overdue, today, this week, later, no date). Done tasks show when you ask for them. The
  board's filters are behind one **Filters** button, which says how many are on; they stay in the URL.
  Click a row to open the usual dialog; change its column with the picker on the right (only where you
  may edit; columns a rule refuses say **not allowed**). Click a group's heading to fold it to one line
  with its count, or use **Collapse all** / **Expand all**; a group shows 5 tasks, then **Show N more**.
  Grouped by due date, a long list starts with Later and No due date folded. This browser remembers what
  you folded; a tile above opens the groups it needs.

Under My tasks, three cards (side by side on a wide screen):

- **My numbers**: only yours, never compared with anyone. Tasks assigned to you that you finished (first
  moved into a done column) this week and in each of the 4 weeks before, as small bars; your lead time
  over the last 30 days (median and 85th percentile, as Analytics computes it); and your ideas turned
  into tasks in the last 30 days, with how many of their tasks are done. Click any of them to see the
  list behind the number. With nothing finished in 5 weeks, the bars are one line that says so.
- **Ideas and Claude**: your newest open ideas (new or exploring) with their status and number, each
  opening the idea, and **All my ideas**; then what Claude is running for you now: your open sessions and
  their agents, with project, branch and how long they have run, linking to Claude sessions.
- **Recent activity**: the latest changes others made to tasks assigned to you or created by you and the
  comments that mention you, on one timeline (5, then **Show more**), and the tasks you opened last in
  this browser.

Beside My tasks on a wide screen (at the bottom below 1100px):

- **My projects**: one row per project you are a member of, with your role, its open tasks, the ones
  assigned to you, and how many task changes others made since you last opened one of its boards.
  Project admins also see Analytics' done (30 days), overdue and columns over their WIP limit on the same
  line. The row opens the project's board.

Home replaced My work: old `/me` links open Home with the same task and grouping. Claude's `get_home` gives
the same summary (numbers, ideas and sessions included) and `list_my_tasks` the My tasks list.

### Task keys

Each task has a key such as `TT-001`. It is the project's key plus a number that counts per project,
across all its boards. Set the key in the project's settings. Claude and the search box accept keys too,
also as `tt-1` or `tt001`.

### Search and jump (⌘K)

Press ⌘K (Ctrl+K), or click **Jump to…** in the sidebar (on a phone, in the top bar), and type. The palette finds, as you type:

- **Tasks** by key (`TT-31`, `tt-031`, `tt031`, or just `31` inside a project), by title, and by words
  in their description or output. The last word may be the start of a word ("webho" finds "webhooks").
  A key match comes first, then the project you are in.
- **Ideas** by title, or by number (`#472`, or just `472` inside a project). Every idea shows its number
  (`#472`) on its row, its card and in its dialog, where a click copies it.
- **Boards and projects**, and **Pages** (Ideas, Canvas, Settings, Home, All ideas, Claude sessions;
  Analytics and Roadmap only for project admins; Users and Security events only for those who may open
  them).

Each group shows at most five rows. Use the arrow keys and Enter: a task opens in its dialog on its board,
an idea in its dialog. Esc closes the palette. With nothing typed, it lists **Recent**, the last five task
dialogs you opened in this browser (kept per account), and the projects with their boards.

Tasks and ideas come from the server (`GET /api/search?q=&project=&limit=`), which returns only what you
may read, exactly as the boards do: other people's personal projects and projects you are not a member of
never appear, not even as a count. Archived projects are not searched.

### The task dialog

A task opens in one dialog with no edit mode. Click the title, a badge (column, priority, start date,
due date, milestone, tags), the description, the output or any other part and change it in place. Every
change is saved at once and shows up in the task's **history** on the right, together with who created it
and its pull requests.

Besides the description, a task has:

- **Start**: an optional start date. The task's bar on the roadmap begins there. A start date cannot be
  after the due date, and start, due and milestone dates lie between 1900 and 2199 (so a mistyped year is
  refused rather than stretching the roadmap).
- **Milestone**: the one milestone of the project the task belongs to, such as a release. Project admins
  choose it. Everyone else sees it as read-only text.
- **Output**: what the work produced, in markdown.
- **Pull requests**: links, shown as `owner/repo#12`.
- **Linked tasks**: relates to, blocks / is blocked by, causes / is caused by, duplicates and follows up,
  between any two tasks of the same project. You link once and the other task shows the inverse. A task
  whose blocker is not in a done column gets a red **Blocked** badge.

Cards show indicators for pull requests, links and output.

### Images

While you edit a task's description, output or a comment, or an idea's problem, outcome or notes, paste
an image, drop one on the box or press **Add image** (on a phone it opens your photos or the camera). It
is uploaded and goes in as `![image](/api/images/…)`, so it shows inline, as wide as the column at most;
click it to see it full size. PNG, JPEG, GIF and WebP only, up to 10 MB. The server checks the file
itself (not its name), removes its EXIF and other metadata (a phone photo's location goes) and keeps it
upright. Only people who can see the task or idea can load it, there are no public links, and each upload
is in the task's history. Removing the markdown keeps the file; deleting the task or idea (or its board or
project) deletes its images. Promoting an idea gives the new task its own copies. Only this app's images
load in markdown: any other image URL shows as a link. Claude sees the image URLs in `get_task` and
`get_idea` but cannot upload. Back up the `images` volume together with the database.

### Drafts

Text you type into a task or an idea is kept as a **draft** until you save or discard it, so closing the
dialog, pressing Escape or reloading loses nothing. Drafts cover a task's title, description, output and
new comment, an idea's title, problem, expected outcome and notes, and the New idea and New personal task
dialogs. Pickers and dates still save at once.

- **A draft looks different from a saved field**: a dashed border and a yellow tint, a **Draft** badge and
  a sentence ("Draft — not saved", then "Saving…" and "Saved"), so it is never colour alone. Reopen the
  task and the field shows the draft with **Continue editing**, **Save** and **Discard**.
- **Closing keeps drafts, with no prompt.** The dialog says how many it holds ("2 drafts"), and a card, an
  idea row or board card and a row of My tasks show a small **Draft** mark while you have one.
- **A change from elsewhere never overwrites a draft.** If the saved text changed while you had a draft
  (another person, Claude or another tab), the field says so and offers **Show saved version**, **Keep my
  draft** and **Discard**; Save then reads **Save anyway**.
- **Where drafts live**: in this browser only, under your username, for up to 30 days (at most 50 drafts,
  100,000 characters each). They do not follow you to another browser or device. If the browser cannot
  keep one, the field says so. **Sign out deletes your drafts** from the browser; a session that merely
  ends (it expires after 12 hours) keeps them.

### Subtasks

A task can have subtasks (one level). Each one is a task in its own right: its own key, card (marked
with its parent's key), priority, due date, tags, description, output, pull requests, links and comments.
The parent's card shows `done/total`, and its dialog lists the subtasks with the same facts a card shows,
and a small form to add one.

### Comments

Each task has a comment thread (markdown, from you or from Claude). It is a good place for what a Claude
session found out or decided, with the session id.

Type `@` in a task's comment box to mention someone: it offers the people who can read the project (arrow
keys and Enter pick one), and a mention shows as a chip. The person gets a notification: the **bell** next
to your account menu (in the top bar on a phone) shows how many are unread, lists who mentioned you, on
which task and when, opens the task, and has **Mark all as read**. Claude's comments mention people the
same way. Mentioning someone who cannot see the task, or yourself, sends nothing. Notifications are kept
for 90 days; one about a task you can no longer see says only that.

### Ideas

Ideas belong to a project and capture the problem, expected outcome, impact and effort (1-5) and links.
A new idea only asks for a title and a project. It then opens in the same large dialog as a task, where
you click any part (title, problem, outcome, notes, status, scores, tags, links) to change it in place.

- **Status at a glance**: every idea has a coloured badge (New, Exploring, Turned into tasks, Discarded).
  The badge is a menu: pick another status without opening the idea. Picking **Turned into tasks** opens
  Make tasks, and moving an idea out of it asks first (its tasks stay).
- **Tabs with counts**: Open (new and exploring, the default), New, Exploring, Turned into tasks,
  Discarded and All, each with how many ideas it holds.
- **Board**: switch from List to Board for one column per status, and drag an idea to change its status.
  On a phone it shows one status at a time, with a picker on each card.
- **Progress**: an idea turned into tasks shows "3 tasks · 2 done" with a link to each task, and its badge
  reads **Done** once all of them are in a done column (its status stays Turned into tasks).
- **Custom fields**: the project's fields that apply to ideas (Settings → Custom fields) show under
  **Details** in the idea's right rail, click to edit, with the same types as a task's. Claude sets them
  with `fields` on `add_idea` and `update_idea`.
- **Make tasks** puts an idea on a board of its project as one task, or splits it into several. Values of
  fields that apply to tasks and ideas are copied to the new tasks.
- **Quick wins first** sorts high impact / low effort to the top. Filter by tag or by inventor.

### Views and filters

On a board, the filter bar (search, priority, tags, who created it, due date, assignee, milestone, your own
fields) can be saved as a **view** that appears as a tab. A filtered board is linkable, because its filters
live in the URL.

What is on screen lives in the URL too: an open task, idea or user panel, a canvas comment thread and the
selected note, the list behind an analytics number, the Users page's view and search. Reloading the page,
or opening a copied link, shows the same thing, and Back closes a dialog you opened. The canvas
remembers where you left it (pan and zoom) in this browser.

### Claude sessions

Every Claude Code session in this repository is recorded by the session hook (see Connect Claude
Code). Claude adds notes with `log_session_note` and a summary with `end_session`. Tasks Claude creates,
changes, moves, comments on or adds a pull request to are linked to its session automatically (created,
worked on, completed when moved to a done column); `link_task_to_session` links one by hand.

The **Claude sessions** page lists them with filters for project, branch, status and dates (kept in the
URL). A session shows its id and the `claude --resume <id>` command, each with a copy button, its status
(**open**, **ended**, or **not closed** when it has had no activity for 12 hours), start, end or last
activity, duration, branch and commit, worktree folder, model, the tasks it touched, notes and summary.
Background agents are listed under the session that started them, with their type, status, branch and
worktree; an agent shows who started it instead of a resume command. They are folded under their session
(a session with a running agent starts unfolded): the chevron line says how many there are, how many are
open and when the newest started, and **Collapse all** / **Expand all** sit in the page header. What you
fold is remembered in this browser. A task's dialog
lists the sessions that touched it. A session belongs to the person whose token recorded it: only they
can change it, and a session without a project is visible to them and to application admins only.

### Analytics

Each project has an **Analytics** tab, for project admins only. Other members of the project do not see
it, and the API answers them as if it did not exist (404), People included. It has its own tabs:

- **Overview**: how the work flows.
  - Throughput and created vs completed, per week, and the completion rate (done for every task created)
  - Lead time and cycle time, as median and 85th percentile in days, and the lead time per week
  - Done tasks by board, tag or priority
  - Work in progress per column, with its WIP limit marked
  - Blocked tasks, overdue tasks and the oldest open tasks
  - Claude's share of the work, and the ideas funnel
  - **Boards** (when no board is picked): one row per board with open tasks, tasks done, tasks in
    progress against the columns' WIP limits, blocked, overdue, median lead time and rework. Each number
    opens its tasks; a row (or its filter button) narrows the page to that board
  - **Subtask progress**: how many parents have every subtask done, and which are **ready to close**
    (every subtask done, the parent still open). A subtask counts wherever it sits; the period does not
    apply
- **Dates**: due dates and milestones.
  - Finished on time or late (against the current due date)
  - Due in the next 7 or 14 days, overdue tasks by how late they are, open tasks without a due date
  - Planned days (start to due) against actual days (start to done)
  - Each milestone's progress, marked **at risk** when tasks are still open and its target date is within
    7 days or past, and its **likely date** (85 %), marked **Late** when that is after the target
  - **Forecast**: when the open tasks (under the board and tag filters), or a milestone's open tasks on any
    board, are likely done: three dates, at 50 %, 85 % and 95 % confidence. It replays the last 42 days of
    finished work 10,000 times (a Monte Carlo forecast), so it needs at least 10 tasks done in those days;
    with fewer it says so instead of guessing. **How many by** gives the number of tasks done by a date you
    pick, in 85 % of the runs. The numbers stay the same all day, and the target and date live in the URL.
- **Flow**: where the work spends its time.
  - Time in each column (median and 85th percentile days) for the tasks finished in the period, and how
    many tasks wait in each column now
  - **Reviewed**: tasks that passed through the review column, with the median time there. The review
    column is the one named Review; pick another in the tab (it is kept in the URL)
  - **Sent back**: tasks moved to an earlier column of the same board, and the rework rate (sent back of
    the tasks done)
  - Cumulative flow: tasks in each column at the end of each day (each week for 180 and 365 days)
  - Cycle time per task, one dot each with the median and 85th percentile lines; a dot opens the task
  - Age of open work, in buckets of 0–7, 8–30, 31–90 and 90+ days
- **Blockers**: how long work waits on other tasks.
  - Time blocked: the median days the tasks finished in the period spent blocked, and how many were ever
    blocked. A task is blocked while another task blocks it and that task is still open.
  - Blocked tasks at the end of each week
  - Top blockers: the open tasks that block the most open tasks now, and the longest block they cause; a
    row opens the blocker. A blocker counts wherever it sits, even outside the board or tag filter.
- **People**: per person, and for Claude, in the period: tasks done (who made the first move to a done
  column), created and commented on; reviews (moves out of the review column, passed or sent back); the
  median lead and cycle time of the tasks they finished; open tasks they created. Work done through
  Claude counts on Claude's row, and the person's row says "+N via Claude".
  - Project admins see everyone with activity in the period or a membership. Nobody else sees any row,
    not even their own.
  - Rows are in username order with Claude last. On purpose there is no sorting, colouring or chart by a
    number: these are not rankings.
  - A project admin can turn the tab off in the project's settings (General → "Show per-person
    numbers"); then nobody sees it, and the API answers 404.
  - These are personal data about people's work. Where the tracker is used with employees, check with
    whoever is responsible for data protection (a DPIA may be needed) before relying on them, and keep
    the tab off until then.

The filters are the tab, the period (7, 30, 90, 180 or 365 days), the board and the tag. They live in the URL, so a filtered
page can be linked and shows the same numbers. Click a number or a chart point to list the tasks behind
it, and select a task in the list to open its dialog. Weeks start on Monday, in your browser's time zone.
The numbers refresh when the page opens or a filter changes. They do not update live.

**Export** (top right) downloads any list behind a number as a CSV file, with the filters you chose in
the file name; an open list also has its own **Download CSV** link. The file holds exactly the rows the
list shows, opens in any spreadsheet (UTF-8, ISO dates), and text that a spreadsheet could run as a
formula is written with a leading `'`. Each download is recorded in the security events. **Print / Save
as PDF** opens your browser's print dialog: the printed page shows the project, the filters and the date,
without the sidebar and the controls.

**Reports** (the last tab) schedules a report of a tab, weekly or monthly at an hour in a time zone, with the
page's filters. At that time the app makes a run: it keeps the tab's numbers as they were and every list as a
CSV file, and lists it under **Runs** with its status (late when the app was down at its time, failed with the
reason). **Open report** shows a run as a page of its stored numbers, ready for Print / Save as PDF; **Run now**
makes one at once. A run uses the rights of the person who made the schedule: if they stop being a project
admin or are disabled, the schedule pauses until an admin turns it on again. Each schedule keeps its last runs
(12 by default). A schedule may also call a **webhook** (https only, never your own machine or local network):
it receives the project, the schedule, the filters, five headline numbers and a link to the run, never task
titles or names. Set `TRACKER_PUBLIC_URL` in `.env` to the address people open the app at, so those links work.

### Roadmap

Each project has a **Roadmap** tab. Only project admins see it, and the API refuses everyone else. It
shows the planned work on a timeline:

- **Lanes**: one lane per board. A task with a due date is a bar from its start date (or the day it was
  created, when it has none) to its due date. Done tasks are faded. Inside a lane the rows go by start,
  earliest at the top (then due date, then board order); a subtask stays right under its parent.
- **Status colours**: a bar has its column's colour, never its priority's. A column without its own
  colour gets one by its place on the board: grey for the first column, green for a done column, and a
  distinct colour for each column between. The legend above the timeline lists the statuses drawn.
- **Hover box**: rest the pointer on a bar, or on its row in the list (or reach the row with the
  keyboard), to see its key, title, status, priority, dates, milestone, board and flags (overdue,
  starts before a blocker is finished, done).
- **Today line**: a vertical line at today's date. An overdue task has a warning segment from its due
  date to that line.
- **Filters**: a board, a tag and a milestone (or "No milestone"), kept in the URL.
- **Zoom**: day, week, month or quarter. Days labels every day, so milestones a day apart stand apart.
- **Range**: the timeline reaches every dated task and milestone, however old or far ahead, with a margin
  before the first and after the last (one unit of the zoom, a week at Days). It opens around today, and
  **Today** above the timeline scrolls back there. Scroll with the wheel, the trackpad, the scrollbars or a
  swipe, or drag an empty part of the timeline. Clicking a task in the list, or reaching it with the
  keyboard, scrolls to its bar.
- **Milestones**: a marker at each target date, with the done and total count of its tasks. A milestone
  is late when its date has passed and tasks in it are still open. Select a milestone to highlight its
  tasks.
- **Dependencies**: a blocking link draws an arrow from the blocker to the blocked task. The arrow is a
  conflict when the blocker is due after the blocked task starts.
- **Unscheduled**: open tasks without a due date, urgent first. **Later**: open ideas (status new or
  exploring), best impact for least effort first.

Drag a bar to move it. Both dates move together, as one history entry. Drag a bar's end to change only
its due date. Drag a task from **Unscheduled** onto the timeline to give it a due date. Click a bar to
open its task dialog.

The board and tag filters and the zoom are in the URL, so a view can be linked.

### Canvas

Each project has one **Canvas** tab: a shared space for the early, messy part of planning, before anything
goes into Ideas or onto a board. Every member of the project sees the same canvas, and changes appear live
on other open screens.

- **Notes** are short sticky notes (up to 500 characters, with markdown) in five colours. Double-click an
  empty spot, or use the button, to add one. Drag a note to move it, use its handle to resize it, and click
  its text to edit it in place.
- **Groups** are labelled areas. Drag a group's header to move it with the notes inside, and drop notes into
  or out of it.
- **Make idea** and **Make task** turn a note into an idea or a task. The note keeps a link to the result.
- **Comments**: each note has its own short thread, like a task.
- Pan by dragging the background, and zoom with the mouse wheel or the buttons. The view is not saved.

Who can do what:

- **Admins and editors** add, change, move, group and delete notes and groups, and make ideas or tasks.
- **Reviewers** read the canvas and comment on notes.
- **Auditors** read the canvas only.
- Non-members do not see the canvas at all.

When two people move the same note at once, the last move wins, and nobody is warned. Notes move with the
pointer only: the keyboard can edit, recolour, comment on and convert a note, but not move or resize it yet.

Claude can do the same through MCP: read the canvas, add, change, delete and convert notes (to an idea
or a task), manage groups, and read and add note comments (see [docs/mcp-tools.md](docs/mcp-tools.md#canvas)).

### Customisation

Click your name at the bottom of the sidebar (on a phone, your initials in the top bar) to open your
account menu. It is grouped:

- **Account:** **Password and sign-in** (password, authenticator, personal tokens).
- **Administration**, only for the roles that have it: **Users** (application admins) and **Security
  events** (application admins and auditors). They are not in the sidebar.
- **Appearance:** **Theme: <name>** opens the themes (**Soft studio**, **Night shift**, **Drafting
  table**, **High contrast**, **Warm**, **Forest**, **Ocean** or **Mono**), and the mode sits below it:
  **Light**, **Dark** or **System**, which follows your computer's setting and is the default. The choice
  is saved on your account, so it follows you to every browser.
- **Sign out**, last.

When one of those pages is open, the menu marks it and the button on your name shows its name.

Each stack keeps its own sign-in cookie (`tt_session_<tag>`, the tag derived from `TRACKER_SECRET_KEY`):
browsers share cookies between all the ports of one host, so with one shared name, signing in to a
second stack on `localhost` (another worktree, the production build of another checkout) used to sign
you out of the first.

A sign-in lasts 12 hours. Five minutes before it ends, a notice at the bottom of the page says when, so
you can save your work. When a session has ended (expired, or signed out elsewhere), the app goes
straight to the sign-in page and says "Your session ended. Sign in again."

The sidebar lists your projects and, under **Workspace**, **Home**, **Personal**, **All ideas** and
**Claude sessions**. Opening the app (`/`) always shows Home.

The sidebar collapses to a narrow rail of icons with the button next to the app name, and remembers
that choice. While collapsed, resting the pointer on the rail opens it over the page until the pointer
leaves; that does not change the remembered choice.

### On a phone

Below 768px wide the app has a phone layout; a desktop looks as before.

- **Navigation**: a slim bar at the top instead of the sidebar, so pages use the whole width. The menu
  button opens the sidebar over the page (it closes again after you pick a page or tap outside it), then
  **Jump to…** and the button with your initials for the account menu.

- **Board**: one column at a time. Swipe sideways or tap a column in the row above the lanes (it shows
  each column's number of tasks). A swipe never moves a card: to drag one, hold it for a moment first.
  Or move it with the column picker under each card, or the Status picker in the task.
- **Filters**: behind the **Filters** button (it shows how many are on); the link keeps them, as on a
  desktop. Home's My tasks has the same button, and Home's tiles scroll sideways inside their row.
- **Tasks and ideas** open full screen; the properties come after the comments.
- **Project header**: the name on one line, then icon tabs (Ideas, Canvas, Roadmap, Analytics).
- **Roadmap**: a narrower task list, and the timeline pans inside its box. Tables and tab rows scroll
  inside their own box, never the page.
- Fields use 16px text, so the phone does not zoom in when you type, and the app keeps clear of the notch
  and the home indicator.

Everything visual is a CSS variable in [`frontend/src/theme.css`](frontend/src/theme.css) (colours, radius,
fonts, card density, lane width). The logo is [`frontend/public/favicon.svg`](frontend/public/favicon.svg) (the
browser tab icon; `python3 scripts/make_favicon.py` remakes `favicon.ico` and `apple-touch-icon.png` from it
with `rsvg-convert`), drawn in the theme's accent inside the app (`AppLogo`). The UI components in [`frontend/src/components/ui`](frontend/src/components/ui)
are plain code you own.

## Recovering access

- **Forgot the password**: there is no email reset. An application admin sets a temporary password on
  the **Users** page. You choose your own password at your next sign-in.
- **Lost the phone, recovery codes kept**: sign in with the password and one recovery code. Each code
  works once.
- **Lost the phone and the recovery codes**: an application admin clicks **Reset authenticator** for
  your account. That ends your sessions. At your next sign-in you set up a new authenticator.
- **Locked out**: five failed sign-in steps lock an account for 15 minutes, and then it opens again by
  itself. An admin's password reset also clears the lock.
- **No application admin can sign in**: the `TRACKER_ADMIN_*` values only create the first admin, and
  only while no admin exists, so changing them does nothing now. Restore a database dump from before the
  problem, or make another account an application admin in the database (`make shell-db`, table
  `users`, column `app_role`).

## Development

- `make test`: backend tests (pytest) against a real Postgres, on up to 4 workers with a database each
  (`tracker_test_gw0`, ...). `PYTEST_ADDOPTS="-n 0" make test` runs them one at a time, for debugging.
- `make fmt`: format the backend code with ruff.
- `make logs`: follow the containers' logs.
- `make shell-db`: open a `psql` shell on the database.
- `python3 -m unittest discover -s tests` (or `make unit`): the release tooling, script and docs tests.
  They use only the standard library and run on the host without Docker.
- `make e2e`: the browser tests (see below); `make e2e-changed` runs only those affected by your changes
  since `origin/main`, for quick runs while working.
- `make check`: everything CI runs (backend tests, ruff, `alembic check`, typecheck and build, unit tests)
  plus the browser tests. Green here means green in CI. Its typecheck (`make typecheck`) also checks the
  browser tests' TypeScript in `e2e/` on the host (TT-049), so run `make e2e-install` once first.

### Checks before every push

CI no longer runs the browser tests (TT-035, [ADR-0011](docs/adr/0011-run-browser-tests-locally-before-push.md)):
they run on your machine, before every push, through a versioned git hook. Install it once per clone
(every worktree shares it):

```bash
make install-git-hooks   # git config core.hooksPath .githooks
```

`git push` then runs [`scripts/pre_push.py`](scripts/pre_push.py) against this checkout's own stack
(starting it with `make up` if it is down): ruff, `make typecheck` (frontend and `e2e/`) and the unit tests, then `make e2e`. A failure
stops the push and says which step failed (Playwright's output is in `e2e/test-results`). Pushes of only
`*.md`, `docs/` or `specs/` run just the unit tests; pushes to `main` or `pr-evidence`, tags and branch
deletions run nothing. `SKIP_E2E=1 git push` skips the browser tests, and `git push --no-verify` skips
everything: use them only when you know why. The hook refuses to push a branch that is not checked out in
the folder you push from, because it would test another tree: push from the worktree that has it.

Production-like run: `docker compose -f docker-compose.yml -f docker-compose.prod.yml up --build -d`
(UI on :8080, or `WEB_PROD_PORT`). The built UI holds no secret: everyone signs in with their own account, as in development.

### Browser tests and PR evidence

[`e2e/`](e2e) holds [Playwright](https://playwright.dev) tests that drive the real UI of the running
stack (`make up` first). Each test creates its own throwaway project through the API and deletes it
afterwards, so your data is untouched. A crashed run is cleaned up at the start of the next one.

```bash
make e2e-install   # once: npm packages and the Chromium build
make e2e           # run the tests; screenshots land in e2e/evidence/ (git-ignored)
make evidence      # attach this branch's own screenshots (see below) to its PR
make e2e evidence  # run the tests, then attach their screenshots
```

A test saves a screenshot with `evidence(page, "task-dialog-read-only")`. `make evidence`, run from your
machine once the PR exists, runs [`scripts/publish_evidence.py`](scripts/publish_evidence.py) without
rerunning the tests: the pre-push hook has just run them on the same commit. It posts only the branch's own
screenshots: those written since HEAD was committed and named by an `evidence(page, "...")` call in an e2e
spec file changed since `origin/main` (a `${...}` part of a template name matches anything); the rest of
the suite's screenshots are left out (TT-051). If there are none, it says to run `make e2e evidence`.
`python3 scripts/publish_evidence.py --dir <folder>` posts every PNG in a folder you picked instead.
It pushes the PNGs to the `pr-evidence` branch under `pr-<number>/<commit>/` and creates or updates one
PR comment that shows them, so the PR reviewer sees what the UI looked like at that commit. `make e2e`
points the tests at this checkout's stack (`E2E_BASE_URL` and `E2E_API_URL` from `WEB_PORT` and
`API_PORT`); set them yourself to test another instance. The tests sign in as an application admin, taken
from `E2E_ADMIN_USERNAME`, `E2E_ADMIN_PASSWORD` and `E2E_ADMIN_TOTP_SECRET` or, if those are unset, from
the `TRACKER_ADMIN_*` values in `.env`. Each run then creates one account and token per worker and
disables them at the end. The browser runs on the host;
only the app is in Docker.

The spec files run on 4 workers at once (`E2E_WORKERS=2 make e2e`, or `E2E_WORKERS=50%`, changes that);
the tests of one file run in order on one worker. Tests that measure speed or seed hundreds of tasks are
tagged `@alone` and run after the others, one at a time. A new spec file must not depend on another
file, and makes its own projects and accounts (`seedProject`, `createPerson`).

The files in `e2e/tests/phone/` run once, on a `phone` project (the iPhone 13's screen with touch, in
Chromium), and only there: the core flows on a phone (sign in, board, moving a card without dragging,
the task dialog, comments, a new task and a new idea) and a check that no page scrolls sideways.

## CI and releases

| Workflow | Runs on | What it does |
|---|---|---|
| [`ci.yml`](.github/workflows/ci.yml) | every PR (and by hand), not on merges to `main`; a newer push cancels the older run | one quick job: the PR title is a Conventional Commit, the unit tests, and which folders changed ([`scripts/changes.py`](scripts/changes.py)); backend (only when `backend/` or `.github/` changed): ruff, migrations applied to an empty database plus `alembic check`, pytest against Postgres; frontend (only when `frontend/` or `.github/` changed): typecheck and build. The browser tests run locally before each push (see [Checks before every push](#checks-before-every-push)) |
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
