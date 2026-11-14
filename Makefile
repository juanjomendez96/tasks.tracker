.PHONY: trace trace-matrix screenshots docs-rest admin-qr doctor install-user-hooks install-git-hooks skills-sync up down logs migrate test fmt shell-db e2e-install e2e e2e-changed site site-preview site-e2e evidence lan-url lint typecheck unit check

# Select skills from the skills repository and install them into .agents/skills
# (visible to Claude Code via the .claude/skills symlink).
#   make skills-sync                      interactive selection
#   make skills-sync SKILLS=pr-description   or SKILLS=all (non-interactive)
#   make skills-sync SKILLS_REPO=<url|path>  use a different source repo
skills-sync:
	@SKILLS="$(SKILLS)" SKILLS_REPO="$(SKILLS_REPO)" ./scripts/skills-sync.sh

# Traceability (TT-074): the SDD skill's trace check on code-docs/.
#   make trace KEY=TT-074     one change      make trace-matrix   regenerate code-docs/samd/traceability.md
trace:
	python3 .agents/skills/sdd/scripts/trace_check.py --docs-dir code-docs $(if $(KEY),--key $(KEY))

# The REST reference, written from the running code (TT-074).
docs-rest:
	docker compose exec -T api python -m app.rest_docs > code-docs/api/rest.md

# The pictures of the README and the guides (TT-074): seeds a demo project on this checkout's stack,
# shoots it into code-docs/assets and deletes it. Needs make e2e-install.
screenshots:
	cd e2e && E2E_BASE_URL=http://localhost:$(WEB) E2E_API_URL=http://localhost:$(API) npx playwright test -c screenshots.config.ts

trace-matrix:
	-python3 .agents/skills/sdd/scripts/trace_check.py --docs-dir code-docs --write-matrix
	@python3 scripts/matrix_frontmatter.py code-docs/samd/traceability.md

# Host ports of this stack (TT-034): the environment, else .env, else the default. Only these keys
# are read from .env, never the secrets.
port = $(or $($(1)),$(shell sed -n 's/^$(1)=//p' .env 2>/dev/null),$(2))
WEB := $(call port,WEB_PORT,5173)
WEB_PROD := $(call port,WEB_PROD_PORT,8080)
API := $(call port,API_PORT,8000)

# --- App -------------------------------------------------------------------
up:
	@python3 scripts/init_env.py
	@git config core.hooksPath >/dev/null 2>&1 || echo "Tip: run make install-git-hooks, so every push runs the checks and the browser tests first."
	docker compose up --build -d

down:
	docker compose down

logs:
	docker compose logs -f

# Is Claude connected to the tracker? Token, API, and the session hooks (TT-025).
doctor:
	@python3 scripts/doctor.py

# Adds the Claude session hook to ~/.claude/settings.json (a backup is written first), so sessions
# started anywhere in this repository's worktrees are recorded too (TT-027).
install-user-hooks:
	@python3 scripts/install_user_hooks.py

# Runs the checks and the browser tests before every push (.githooks/pre-push, TT-035). Shared by every
# worktree of this repository. Bypass once with `git push --no-verify`, or skip e2e with SKIP_E2E=1.
install-git-hooks:
	git config core.hooksPath .githooks

# Prints the QR code for TRACKER_ADMIN_TOTP_SECRET so you can add the admin account to an
# authenticator app before the first sign-in. Stores nothing.
admin-qr:
	docker compose exec api python -m app.admin_qr

migrate:
	docker compose exec api alembic upgrade head

# Backend tests on up to 4 workers, one database each (TT-039). PYTEST_ADDOPTS="-n 0" runs them serially.
test:
	docker compose exec -e PYTEST_ADDOPTS api pytest

fmt:
	docker compose exec api ruff format app tests

# The fast checks (also run by the pre-push hook), inside this stack's containers.
lint:
	docker compose exec -T api ruff check app tests alembic
	docker compose exec -T api ruff format --check app tests alembic

# The frontend in its container, then the browser tests' TypeScript on the host (TT-049; needs
# make e2e-install, like make e2e).
typecheck:
	docker compose exec -T web npm run typecheck
	cd e2e && npm run typecheck
	cd site && npm run typecheck

unit:
	python3 -m unittest discover -s tests

# Everything CI runs, plus the browser tests: green here means green in CI (TT-035).
check:
	$(MAKE) -f $(firstword $(MAKEFILE_LIST)) test
	$(MAKE) -f $(firstword $(MAKEFILE_LIST)) lint
	docker compose exec -T api alembic check
	$(MAKE) -f $(firstword $(MAKEFILE_LIST)) typecheck
	docker compose exec -T web npm run build
	$(MAKE) -f $(firstword $(MAKEFILE_LIST)) unit
	$(MAKE) -f $(firstword $(MAKEFILE_LIST)) e2e

shell-db:
	docker compose exec db psql -U tracker tracker

# Addresses to open from another device (needs BIND_ADDRESS=0.0.0.0 in .env, see README).
lan-url:
	@name=$$(scutil --get LocalHostName 2>/dev/null); ip=$$(ipconfig getifaddr en0 2>/dev/null); \
	if [ -z "$$name" ] && [ -z "$$ip" ]; then echo "Could not detect this Mac's name or Wi-Fi address (macOS only)."; exit 0; fi; \
	[ -n "$$name" ] && echo "http://$$name.local:$(WEB)  (production build: :$(WEB_PROD))"; \
	[ -n "$$ip" ] && echo "http://$$ip:$(WEB)  (production build: :$(WEB_PROD))"; true

# --- End-to-end tests (Playwright, against the running stack) -----------------------------
e2e-install:
	cd e2e && npm ci --no-fund --no-audit && npx playwright install chromium
	cd site && npm ci --no-fund --no-audit

# Runs the browser tests against this stack (http://localhost:$WEB_PORT) and saves screenshots in
# e2e/evidence.
e2e:
	cd e2e && E2E_BASE_URL=http://localhost:$(WEB) E2E_API_URL=http://localhost:$(API) npx playwright test
	$(MAKE) -f $(firstword $(MAKEFILE_LIST)) site-e2e

# The landing page (TT-077, ADR-0020): a static site in site/, independent of the app and its stack.
#   make site          build it into site/dist (relative paths, works at any address)
#   make site-preview  serve site/dist on a free port (also under /some/sub/path/)
#   make site-e2e      its tests alone (unit-style and browser, they build the site themselves); make e2e runs them too
site:
	cd site && { [ -d node_modules ] || npm ci --no-fund --no-audit; } && npm run build

site-preview: site
	cd site && node scripts/serve.mjs

site-e2e:
	cd e2e && npx playwright test -c playwright.site.config.ts

# Only the browser tests affected by changes since origin/main, for quick runs while working. The
# pre-push hook still runs the whole suite.
e2e-changed:
	cd e2e && E2E_BASE_URL=http://localhost:$(WEB) E2E_API_URL=http://localhost:$(API) npx playwright test --only-changed=origin/main

# Attaches the branch's own screenshots (taken since HEAD was committed by the e2e specs changed since
# origin/main, TT-051) to the current branch's pull request, without rerunning e2e (TT-043). `make e2e
# evidence` runs both.
evidence:
	python3 scripts/publish_evidence.py
