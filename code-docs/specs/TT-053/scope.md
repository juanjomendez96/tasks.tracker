---
title: "Scope: TT-053 Show the sign-in page at once when the session ends"
summary: "Change type: bug fix (UX), released as fix: (patch). Ticket: TT-053 (from idea #469). Status: G1 approved by the main session on the maintainer's behalf (delegation, 2026-11-07); see log.md."
type: "spec"
status: "done"
tags: ["spec", "tt-053"]
aliases: ["TT-053"]
related: []
updated: 2026-11-07
---

# Scope: TT-053 Show the sign-in page at once when the session ends

_Change type: bug fix (UX), released as `fix:` (patch). Ticket: TT-053 (from idea #469). Status: G1 approved by
the main session on the maintainer's behalf (delegation, 2026-11-07); see log.md._

## Problem report
- **Observed:** when the session ends (12-hour expiry, signed out elsewhere, a cookie lost), TanStack Query
  retries each refused request three times (about 7 s of back-off) before the app shows the sign-in page,
  with no reason given. It looks like the page hangs and then signs out by itself (this hid the TT-048
  cookie bug). Sessions also end hard after 12 hours with no warning.
- **Expected:** a 401 is never retried and the sign-in page shows at once with "Your session ended. Sign in
  again."; a few minutes before the 12-hour end the app warns.
- **How to reproduce:** sign in, delete the session cookie in the browser, click another page: the page
  stays blank for several seconds, then the plain sign-in page appears.

## Goal
An ended session goes straight to the sign-in page with a reason, and the person is warned before the
12-hour end.

## In scope
- Queries: no retry on a 401 (other errors keep their three retries); mutations: a 401 also ends the session
  (mutations are not retried today and stay so).
- The sign-in page shows "Your session ended. Sign in again." only when a signed-in session ended, not on a
  first visit nor after Sign out.
- `/api/auth/me` (and the sign-in responses with the same shape) return `session_expires_at`, the expiry
  already stored on the session; the app shows a non-blocking notice 5 minutes before it.
- Docs: CLAUDE.md auth bullet.

## Out of scope
Sliding or renewable sessions, a "stay signed in" button, a countdown, signing out automatically at the
expiry time (the next request does it), keeping unsaved edits across the sign-in, changing the 12-hour
lifetime, cross-tab coordination.

## Affected software items
| Item | Safety class | How it is affected |
|---|---|---|
| Frontend (query client, sign-in page, workspace) | A | No 401 retry, notice, expiry warning. |
| Backend (`api/auth.py`, `schemas.MeOut`) | A | One read-only field. |

## Regulatory impact screen
| Question | Answer | Notes |
|---|---|---|
| Can this change affect patient safety or a clinical output? (ISO 14971) | no | Not a medical device. |
| Does it change how personal or health data is collected, stored, shared or deleted? (GDPR) | no | |
| Does it touch authentication, authorization, secrets, network exposure or logging? (ISO 27001) | yes | The client reacts faster to a refused session; the server's checks and the session lifetime are unchanged. The expiry of the caller's own session is shown to that caller only. |
| Does it create, change or delete a GxP record or its audit trail? (ALCOA+) | no | |
| Does it add or update third-party software (SOUP)? (IEC 62304) | no | |
| Does it change user-facing behavior, labeling or instructions for use? | yes | Notice and warning; CLAUDE.md updated. |

## Safety impact
None (class A).
