---
title: "ADR-0003: Authenticate with cookie sessions for the UI and personal tokens for MCP and the API"
summary: "We will sign people in with a password and then a one-time TOTP code, or a recovery code. A successful sign-in creates a row in the sessions table. The browser holds a random value in the ttsession cookie, which is HttpOnly and."
type: "adr"
status: "Proposed"
tags: ["adr", "decision"]
aliases: ["ADR-0003", "TT-007"]
related: []
updated: 2026-11-03
---

# ADR-0003: Authenticate with cookie sessions for the UI and personal tokens for MCP and the API

- **Status:** Proposed
- **Date:** 2026-11-03
- **Change:** TT-007
- **Requirements:** REQ-TT-007-06, REQ-TT-007-08, REQ-TT-007-09, REQ-TT-007-10, REQ-TT-007-11, REQ-TT-007-15, REQ-TT-007-16, REQ-TT-007-41, REQ-TT-007-44, REQ-TT-007-45, REQ-TT-007-46, REQ-TT-007-48
- **Risks:** RISK-TT-007-01, RISK-TT-007-02, RISK-TT-007-03, RISK-TT-007-05, RISK-TT-007-09
- **Software items:** Backend API (class A), MCP server (class A), Frontend (class A), Database (class A)
- **Supersedes:** N/A

_Save as `docs/adr/0003-authenticate-with-sessions-and-personal-tokens.md`. Once Accepted, never edit this file except to set the status to
`Superseded by ADR-NNNN` or `Deprecated`; record a changed decision in a new ADR._

## Context
Until now one shared secret, `TRACKER_TOKEN`, protected the REST API and MCP. The browser received it
at build time, so anyone who could load the UI could read it. Nothing said who did what, and one
secret could not be revoked for one person. The browser's `EventSource` cannot set headers, so the
token also travelled in the URL of the live-update stream, where it ends up in access logs.

The app must now know who is signing in, must be safe on a home network reached over plain HTTP, and
must give Claude Code and scripts a credential that is not a browser session.

## Decision
We will sign people in with a password and then a one-time TOTP code, or a recovery code. A successful
sign-in creates a row in the `sessions` table. The browser holds a random value in the `tt_session`
cookie, which is `HttpOnly` and `SameSite=Lax`, and `Secure` when the request came over HTTPS. Every
write made with that cookie must also send the session's CSRF value in the `X-CSRF-Token` header. The
live-update stream uses the same cookie. No credential goes in a URL.

We will authenticate Claude Code and scripts with a personal API token, sent as
`Authorization: Bearer`. A token is random, shown once when it is created, stored only as a SHA-256
hash, and revocable. The MCP server and the REST routes both turn the cookie or the token into a
principal (user, application role and channel) before any service runs.

## Alternatives considered
- JWT in local storage: cannot be revoked before it expires, and any script on the page can read it.
- Signed cookie without a session table: cannot be revoked on sign-out, disable or MFA reset.
- OAuth device flow for Claude: more machinery than one local app needs.
- Keep the shared token: no identity per person and no per-person revocation.
- Token in a query parameter for the live stream: leaks the credential into access logs.

## Consequences
- Access ends at once when a session row is deleted, a user is disabled or an authenticator is reset.
- On a plain HTTP home network the cookie crosses the network unencrypted (RISK-TT-007-03). The
  `Secure` flag is set only over HTTPS, so the trusted-network rule in the README stays in force.
- A stolen personal token gives its owner's access without a second factor (RISK-TT-007-09). Tokens
  can be revoked, and the token list shows a prefix and the last use.
- Session and token values are not slow to check, because they are random 256-bit values; a fast
  hash is enough (RISK-TT-007-07). Argon2 is used for passwords only (ADR-0005).
- Two new secrets must be kept out of the repository: `TRACKER_SECRET_KEY` and the bootstrap admin
  password. The start-up check refuses the placeholder key.
- SOUP: no new component in this decision. The libraries it relies on are in ADR-0005.
- Verification: see `specs/TT-007/verification.md`.

## Architecture view
Inline Graphviz in `specs/TT-007/design.md` (section "Architecture view") shows where the principal is
made. The sign-in steps are in the same file (section "Sign-in state machine").
