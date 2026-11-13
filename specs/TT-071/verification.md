# Verification: TT-071

_One row per test run that counts as evidence. Result is `pass` or `fail`. Record the commit the run was made on._

| Test | Requirement | Command | Commit | Date | Result |
|---|---|---|---|---|---|
| TEST-TT-071-01 | REQ-TT-071-01 | `make check` (backend `tests/test_images.py`) | d3ec840 | 2026-11-13 | pass |
| TEST-TT-071-02 | REQ-TT-071-02 | `make check` (backend `tests/test_images.py`) | d3ec840 | 2026-11-13 | pass |
| TEST-TT-071-03 | REQ-TT-071-03 | `make check` (backend `tests/test_images.py`) | d3ec840 | 2026-11-13 | pass |
| TEST-TT-071-04 | REQ-TT-071-04 | `make check` (backend `tests/test_images.py`) | d3ec840 | 2026-11-13 | pass |
| TEST-TT-071-05 | REQ-TT-071-05 | `make check` (backend `tests/test_images.py`) | d3ec840 | 2026-11-13 | pass |
| TEST-TT-071-06 | REQ-TT-071-06 | `make check` (backend `tests/test_images.py`, sessions and a bearer token) | d3ec840 | 2026-11-13 | pass |
| TEST-TT-071-07 | REQ-TT-071-07 | `make check` (backend `tests/test_images.py`) | d3ec840 | 2026-11-13 | pass |
| TEST-TT-071-08 | REQ-TT-071-08 | `make check` (backend `tests/test_images.py`) | d3ec840 | 2026-11-13 | pass |
| TEST-TT-071-09 | REQ-TT-071-09 | `make check` (backend `tests/test_images.py`, deletes and `scheduler.tick`) | d3ec840 | 2026-11-13 | pass |
| TEST-TT-071-10 | REQ-TT-071-10 | `make check` (backend `tests/test_images.py` MCP, `tests/test_mcp_coverage.py`) | d3ec840 | 2026-11-13 | pass |
| TEST-TT-071-11 | REQ-TT-071-11 | `make check` (e2e `tests/images.spec.ts`) | d3ec840 | 2026-11-13 | pass |
| TEST-TT-071-12 | REQ-TT-071-12 | `make check` (e2e `tests/images.spec.ts`) | d3ec840 | 2026-11-13 | pass |
| TEST-TT-071-13 | REQ-TT-071-13 | `make check` (e2e `tests/images.spec.ts`) | d3ec840 | 2026-11-13 | pass |
| TEST-TT-071-14 | REQ-TT-071-14 | `make check` (e2e `tests/phone/images.spec.ts`) | d3ec840 | 2026-11-13 | pass |
| TEST-TT-071-15 | REQ-TT-071-15 | `make check` (backend `tests/test_migration.py`, unit `tests/test_images_deploy.py`); `alembic check` clean | d3ec840 | 2026-11-13 | pass |
| TEST-TT-071-16 | REQ-TT-071-16 | `make check` (backend `tests/test_images.py`) | d3ec840 | 2026-11-13 | pass |

## Run summary
`make check` on d3ec840: pytest 551 passed; ruff and ruff format clean; `alembic check` clean; typecheck
and build clean; unit tests 140 OK; Playwright 256 passed, none flaky.

## Review findings
- A GIF comment survived the first re-encode (Pillow re-reads metadata while seeking frames): fixed by
  re-encoding detached frame copies with `info` emptied; covered by TEST-TT-071-05.
- Every decoded frame is held in memory: the total cap for animations went from 200 to 100 megapixels
  (REQ-TT-071-04). Pillow 13 counts GIF frames without decoding them (measured), so the cap is checked
  before any decode.
- `docker-compose.prod.yml` reset the api's volumes: it now keeps `images` (TEST-TT-071-15 failed first).

## Not verified
- Paste and drop in Safari and Firefox (Playwright runs Chromium only).
- A real phone's photo picker (the phone project is Chromium with an iPhone 13 viewport); iPhone HEIC
  photos are refused (not one of the four types), unless the phone converts them when picking.
- The production nginx image: checked by its config (`tests/test_images_deploy.py`), not run.
