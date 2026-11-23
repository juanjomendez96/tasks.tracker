---
title: "Running the stack"
summary: "Quick start with make up, host ports and second stacks, LAN access, recovering access, and how checks, browser tests, evidence, CI and releases work."
type: "feature"
tags: ["feature", "operations", "ci"]
aliases: ["TT-034", "TT-035", "TT-039", "quick start", "ci", "releases"]
related: ["[[architecture]]", "[[features/users-and-roles]]", "[[0011-run-browser-tests-locally-before-push]]", "[[0013-run-test-suites-in-parallel]]"]
source: ["docker-compose.yml", "docker-compose.prod.yml", "Makefile", "scripts/pre_push.py", "scripts/changes.py", "scripts/publish_evidence.py", "scripts/init_env.py", ".github/workflows/ci.yml", ".github/workflows/release.yml"]
updated: 2026-11-23
---

# Running the stack

## What it does

### Quick start

You need Docker. Everything else runs in containers.

1. Build and start the stack (database, API and web UI):

   ```sh
   make up
   ```

   The first run creates `.env` from [`.env.example`](../../.env.example). It fills in two secrets: a key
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

4. Create a personal token for Claude (see [Connect Claude Code](connect-claude-code.md)).

5. Invite the other people who will use the app (see [Users and roles](users-and-roles.md)).

Other useful URLs (with the default ports):

- Board: http://localhost:5173
- API docs: http://localhost:8000/docs
- MCP endpoint: http://localhost:8000/mcp

### Ports and a second stack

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

### Use it from another device on your home network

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

### Recovering access

- **Forgot the password**: there is no email reset. An application admin sets a temporary password on
  the **Administration** page. You choose your own password at your next sign-in.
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

### Development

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

CI no longer runs the browser tests (TT-035, [ADR-0011](../adr/0011-run-browser-tests-locally-before-push.md)):
they run on your machine, before every push, through a versioned git hook. Install it once per clone
(every worktree shares it):

```bash
make install-git-hooks   # git config core.hooksPath .githooks
```

`git push` then runs [`scripts/pre_push.py`](../../scripts/pre_push.py) against this checkout's own stack
(starting it with `make up` if it is down): ruff, `make typecheck` (frontend and `e2e/`) and the unit tests, then `make e2e`. A failure
stops the push and says which step failed (Playwright's output is in `e2e/test-results`). Pushes of only
`*.md` or `code-docs/` run just the unit tests; pushes to `main` or `pr-evidence`, tags and branch
deletions run nothing. `SKIP_E2E=1 git push` skips the browser tests, and `git push --no-verify` skips
everything: use them only when you know why. The hook refuses to push a branch that is not checked out in
the folder you push from, because it would test another tree: push from the worktree that has it.

Production-like run: `docker compose -f docker-compose.yml -f docker-compose.prod.yml up --build -d`
(UI on :8080, or `WEB_PROD_PORT`). The built UI holds no secret: everyone signs in with their own account, as in development.

### Browser tests and PR evidence

[`e2e/`](../../e2e) holds [Playwright](https://playwright.dev) tests that drive the real UI of the running
stack (`make up` first). Each test creates its own throwaway project through the API and deletes it
afterwards, so your data is untouched. A crashed run is cleaned up at the start of the next one.

```bash
make e2e-install   # once: npm packages and the Chromium build
make e2e           # run the tests; screenshots land in e2e/evidence/ (git-ignored)
make evidence      # attach this branch's own screenshots (see below) to its PR
make e2e evidence  # run the tests, then attach their screenshots
```

A test saves a screenshot with `evidence(page, "task-dialog-read-only")`. `make evidence`, run from your
machine once the PR exists, runs [`scripts/publish_evidence.py`](../../scripts/publish_evidence.py) without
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

### CI and releases

| Workflow | Runs on | What it does |
|---|---|---|
| [`ci.yml`](../../.github/workflows/ci.yml) | every PR (and by hand), not on merges to `main`; a newer push cancels the older run | one quick job: the PR title is a Conventional Commit, the unit tests, and which folders changed ([`scripts/changes.py`](../../scripts/changes.py)); backend (only when `backend/` or `.github/` changed): ruff, migrations applied to an empty database plus `alembic check`, pytest against Postgres; frontend (only when `frontend/` or `.github/` changed): typecheck and build. The browser tests run locally before each push (see [Checks before every push](running-the-stack.md#checks-before-every-push)) |
| [`release.yml`](../../.github/workflows/release.yml) | push to `main` | works out the next version, updates the version in `backend/pyproject.toml` and `frontend/package.json` (and its lockfile), adds the release entry to [`CHANGELOG.md`](../../CHANGELOG.md), commits `chore(release): vX.Y.Z`, creates the `vX.Y.Z` tag and a GitHub release with the same notes |

Versioning follows Conventional Commits since the last `v*` tag. The highest bump wins:

| Commit type | Bump |
|---|---|
| `fix:` | patch (`0.0.1` to `0.0.2`) |
| `feat:` | minor (`0.0.2` to `0.1.0`) |
| `feat!:`, any type with `!`, or a `BREAKING CHANGE:` footer | major |
| `docs:`, `chore:`, `test:`, `ci:`, `refactor:` | no release |

With no tag yet the base is `0.0.0`, so the first `fix:` releases `v0.0.1` and the first `feat:`
`v0.1.0`. Use squash merges with a Conventional Commit PR title, because the title becomes the commit
that decides the bump. The scripts live in [`scripts/`](../../scripts) (`next_version.py`, `changelog.py`,
`set_version.py`) and are covered by the tests in [`tests/`](../../tests); run them with
`python3 -m unittest discover -s tests`. See what the next release would be with
`python3 scripts/next_version.py`. Do not edit `CHANGELOG.md` or the version fields by hand.

The release commit is pushed straight to `main` by the workflow, so branch protection on `main` must
allow GitHub Actions to push.

## How it works

- **Containers.** `docker-compose.yml` runs `db` (PostgreSQL 17), `api` (FastAPI with reload, runs `alembic upgrade head` first) and `web` (Vite); only the host side of a port follows `WEB_PORT`, `API_PORT`, `DB_PORT` and `WEB_PROD_PORT` (TT-034, checked by `tests/test_lan_access.py`). The API and database publish on `127.0.0.1` only; the UI follows `BIND_ADDRESS`. See [architecture](../architecture.md).
- **First run.** `make up` creates `.env` from `.env.example` with a generated `TRACKER_SECRET_KEY` and admin password, printed once (`scripts/init_env.py`). `make admin-qr` prints the QR for `TRACKER_ADMIN_TOTP_SECRET`.
- **Pre-push.** The versioned hook `.githooks/pre-push` runs `scripts/pre_push.py` (ruff, typecheck, unit tests and `make e2e` against the checkout's own stack, [ADR-0011](../adr/0011-run-browser-tests-locally-before-push.md)). Its decisions are a pure `plan()`; a push of only Markdown or `code-docs/` runs just the unit tests (`scripts/changes.py`).
- **Tests.** Backend tests run against a real Postgres under pytest-xdist, one database per worker; e2e specs run on 4 workers, each with its own account ([ADR-0013](../adr/0013-run-test-suites-in-parallel.md)).
- **Evidence.** `make evidence` runs `scripts/publish_evidence.py`: it attaches the branch's own screenshots to its PR, from the `pr-evidence` branch.
- **Releases.** `.github/workflows/release.yml` works out the version from Conventional Commit PR titles with `scripts/next_version.py`, `changelog.py` and `set_version.py`. Never edit `CHANGELOG.md` or versions by hand.
- **Specs.** Every change follows the [SDLC guide](../samd/sdlc.md); its spec lives in [specs](../specs/README.md); `make trace KEY=TT-NNN` checks the traceability.

## Source and tests

Source:

- [`docker-compose.yml`](../../docker-compose.yml)
- [`docker-compose.prod.yml`](../../docker-compose.prod.yml)
- [`Makefile`](../../Makefile)
- [`scripts/pre_push.py`](../../scripts/pre_push.py)
- [`scripts/changes.py`](../../scripts/changes.py)
- [`scripts/publish_evidence.py`](../../scripts/publish_evidence.py)
- [`scripts/init_env.py`](../../scripts/init_env.py)
- [`.github/workflows/ci.yml`](../../.github/workflows/ci.yml)
- [`.github/workflows/release.yml`](../../.github/workflows/release.yml)

Interfaces:

- [REST API reference](../api/rest.md)

Tests:

- [`backend/tests/test_parallel.py`](../../backend/tests/test_parallel.py)
- [`e2e/tests/lan-access.spec.ts`](../../e2e/tests/lan-access.spec.ts)
- [`e2e/tests/ports.spec.ts`](../../e2e/tests/ports.spec.ts)
- [`tests/test_pre_push.py`](../../tests/test_pre_push.py)
- [`tests/test_changes.py`](../../tests/test_changes.py)
- [`tests/test_lan_access.py`](../../tests/test_lan_access.py)
- [`tests/test_makefile_ports.py`](../../tests/test_makefile_ports.py)
- [`tests/test_publish_evidence.py`](../../tests/test_publish_evidence.py)
- [`tests/test_init_env.py`](../../tests/test_init_env.py)
- [`tests/test_next_version.py`](../../tests/test_next_version.py)

Decisions: [ADR-0011](../adr/0011-run-browser-tests-locally-before-push.md), [ADR-0013](../adr/0013-run-test-suites-in-parallel.md).

See also: [architecture](../architecture.md), [users-and-roles](users-and-roles.md).
