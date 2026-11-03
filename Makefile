.PHONY: admin-qr doctor install-user-hooks skills-sync up down logs migrate test fmt shell-db e2e-install e2e evidence lan-url

# Select skills from the skills repository and install them into .agents/skills
# (visible to Claude Code via the .claude/skills symlink).
#   make skills-sync                      interactive selection
#   make skills-sync SKILLS=pr-description   or SKILLS=all (non-interactive)
#   make skills-sync SKILLS_REPO=<url|path>  use a different source repo
skills-sync:
	@SKILLS="$(SKILLS)" SKILLS_REPO="$(SKILLS_REPO)" ./scripts/skills-sync.sh

# --- App -------------------------------------------------------------------
up:
	@python3 scripts/init_env.py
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

# Prints the QR code for TRACKER_ADMIN_TOTP_SECRET so you can add the admin account to an
# authenticator app before the first sign-in. Stores nothing.
admin-qr:
	docker compose exec api python -m app.admin_qr

migrate:
	docker compose exec api alembic upgrade head

test:
	docker compose exec api pytest

fmt:
	docker compose exec api ruff format app tests

shell-db:
	docker compose exec db psql -U tracker tracker

# Addresses to open from another device (needs BIND_ADDRESS=0.0.0.0 in .env, see README).
lan-url:
	@name=$$(scutil --get LocalHostName 2>/dev/null); ip=$$(ipconfig getifaddr en0 2>/dev/null); \
	if [ -z "$$name" ] && [ -z "$$ip" ]; then echo "Could not detect this Mac's name or Wi-Fi address (macOS only)."; exit 0; fi; \
	[ -n "$$name" ] && echo "http://$$name.local:5173  (production build: :8080)"; \
	[ -n "$$ip" ] && echo "http://$$ip:5173  (production build: :8080)"; true

# --- End-to-end tests (Playwright, against the running stack) -----------------------------
e2e-install:
	cd e2e && npm ci --no-fund --no-audit && npx playwright install chromium

# Runs the browser tests against http://localhost:5173 and saves screenshots in e2e/evidence.
e2e:
	cd e2e && npx playwright test

# Runs the tests, then attaches their screenshots to the current branch's pull request.
evidence: e2e
	python3 scripts/publish_evidence.py
