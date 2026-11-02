.PHONY: skills-sync up down logs migrate test fmt shell-db e2e-install e2e evidence

# Select skills from the skills repository and install them into .agents/skills
# (visible to Claude Code via the .claude/skills symlink).
#   make skills-sync                      interactive selection
#   make skills-sync SKILLS=pr-description   or SKILLS=all (non-interactive)
#   make skills-sync SKILLS_REPO=<url|path>  use a different source repo
skills-sync:
	@SKILLS="$(SKILLS)" SKILLS_REPO="$(SKILLS_REPO)" ./scripts/skills-sync.sh

# --- App -------------------------------------------------------------------
up:
	@test -f .env || cp .env.example .env
	docker compose up --build -d

down:
	docker compose down

logs:
	docker compose logs -f

migrate:
	docker compose exec api alembic upgrade head

test:
	docker compose exec api pytest

fmt:
	docker compose exec api ruff format app tests

shell-db:
	docker compose exec db psql -U tracker tracker

# --- End-to-end tests (Playwright, against the running stack) -----------------------------
e2e-install:
	cd e2e && npm ci --no-fund --no-audit && npx playwright install chromium

# Runs the browser tests against http://localhost:5173 and saves screenshots in e2e/evidence.
e2e:
	cd e2e && npx playwright test

# Runs the tests, then attaches their screenshots to the current branch's pull request.
evidence: e2e
	python3 scripts/publish_evidence.py
