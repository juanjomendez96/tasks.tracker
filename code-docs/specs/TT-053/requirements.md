---
title: "Requirements: TT-053"
summary: "Requirements of TT-053: A refused session goes straight to the sign-in page; No notice without an ended session; Warn before the 12-hour end."
type: "spec"
status: "done"
tags: ["spec", "tt-053"]
aliases: ["TT-053"]
related: []
updated: 2026-11-07
---

# Requirements: TT-053

_EARS wording. Status: G2 approved by the main session on the maintainer's behalf (delegation, 2026-11-07). Total: 3 requirements._

### REQ-TT-053-01: A refused session goes straight to the sign-in page
- **Statement:** WHEN a request of a query or a mutation is refused with 401 while a person is signed in, the system shall not retry it and shall show the sign-in page with the notice "Your session ended. Sign in again."; other errors shall keep their current retries.
- **Type:** functional (UI)
- **Source:** ticket "Expected"
- **Acceptance criteria:**
  - With the session cookie gone, opening another page shows the sign-in page with the notice within 2 s, and the refused request was sent once.
  - A refused mutation (an edit) also shows the sign-in page with the notice.

### REQ-TT-053-02: No notice without an ended session
- **Statement:** WHEN the sign-in page is shown on a first visit or after the person chose Sign out, the system shall not show the session-ended notice.
- **Type:** functional (UI)
- **Source:** ticket "Expected" (only when a signed-in session ended)
- **Acceptance criteria:**
  - A signed-out first visit and a Sign out show the sign-in page without the notice.

### REQ-TT-053-03: Warn before the 12-hour end
- **Statement:** The `/api/auth/me` response shall carry the caller's session expiry (`session_expires_at`, the time stored on the session), and WHILE the signed-in session ends within 5 minutes, the app shall show a non-blocking notice that names the time it ends and can be dismissed.
- **Type:** functional (API, UI)
- **Source:** maintainer's decision (warning, if it can be exposed simply)
- **Acceptance criteria:**
  - `/api/auth/me` returns the session row's expiry (12 hours after sign-in).
  - With 4 minutes left the notice shows and Dismiss hides it; with 12 hours left it does not show.
