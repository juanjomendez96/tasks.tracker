---
title: "Design: TT-053"
summary: "Status: G3 approved by the main session on the maintainer's behalf (delegation, 2026-11-07). No ADR: a query client option, one read-only response field and a notice; nothing stored, easy to reverse."
type: "spec"
status: "done"
tags: ["spec", "tt-053"]
aliases: ["TT-053"]
related: []
updated: 2026-11-07
---

# Design: TT-053

_Status: G3 approved by the main session on the maintainer's behalf (delegation, 2026-11-07). No ADR: a query
client option, one read-only response field and a notice; nothing stored, easy to reverse._

## Client (`main.tsx`, `lib/auth.ts`)
- `retry(count, error)`: `false` for an `ApiError` with status 401, else `count < 3` (TanStack's default).
- `QueryCache` and a new `MutationCache` share one `onError`: `sessionEnded(qc, error)` in `lib/auth.ts`. On a
  401, when `["me"]` holds a user, it sets `["session-ended"]` to `true` and `["me"]` to `null` (App then shows
  `SignIn`). Without a signed-in user (first visit, after Sign out) it does nothing.
- `SignIn` reads `["session-ended"]` once when it mounts and shows the notice (`role="status"`). Signing in
  (`useSignedIn`) and Sign out (`useSignOut`) already remove every query except `["me"]`, the flag included.

## Server (`api/auth.py`, `schemas.MeOut`)
- `MeOut.session_expires_at: datetime`, from the `UserSession.expires_at` already stored (fixed at sign-in,
  never extended). `/me` reads it from the resolved session; `/totp` and `/enrol/confirm` from `NewSession`.

## Expiry warning (`features/auth/SessionWarning.tsx`, rendered by `Workspace`)
- A timer set to 5 minutes before `session_expires_at` (at once when less is left); then a fixed, non-modal
  notice at the bottom (`role="status"`): "Your session ends at HH:MM. Save your work, then sign in again."
  with a Dismiss button. Nothing at the expiry itself: the next request is refused and REQ-01 applies.

## Tests
- `backend/tests/test_signin.py`: `/api/auth/me` returns `session_expires_at` = sign-in time + 12 h.
- `e2e/tests/session-ended.spec.ts`: cookie removed, then a page change (one request, sign-in with notice
  within 2 s); a refused edit; a first visit and Sign out without the notice; the warning with a stubbed
  `/api/auth/me` (4 minutes left and 12 hours left).

## Rejected alternatives
- Global `retry: false`: loses the retries that hide passing network errors (RISK-01).
- Notice when `me` goes from a user to `null`: Sign out does the same (RISK-02).
- A separate `/api/auth/session` endpoint: one field on `/me` is enough.
- Signing out on a timer at the expiry: the next request already does it; client clocks drift.
