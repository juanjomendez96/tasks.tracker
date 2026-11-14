---
title: "services/tokens.py"
summary: "Personal API tokens"
type: "module"
tags: ["module", "backend", "service"]
aliases: ["svc-tokens", "tokens service"]
related: ["[[features/connect-claude-code]]", "[[0003-authenticate-with-sessions-and-personal-tokens]]", "[[svc-audit]]", "[[svc-clock]]", "[[svc-crypto]]", "[[svc-errors]]"]
source: ["backend/app/services/tokens.py"]
updated: 2026-11-14
---

# services/tokens.py

[Source](../../backend/app/services/tokens.py) · 78 lines

## Responsibility

Personal API tokens: how Claude and scripts act as a person. Shown once, kept only as a hash.

## Key functions

| Name | What it does |
|---|---|
| `create_token` | Takes `name`, `expires_at`. |
| `list_tokens` |  |
| `revoke_token` | Takes `token_id`. |
| `resolve_token` | The person a token stands for, or None when it is unknown, expired, revoked or disabled. |

## Events and history

Publishes no SSE event of its own.

## Permissions

Makes no access decision of its own: the caller (another service) has already checked, or the data is not tied to a project.

## Used by

- REST routers: `api/tokens.py`
- MCP tools in `mcp_server.py`

## Uses

[audit](svc-audit.md), [clock](svc-clock.md), [crypto](svc-crypto.md), [errors](svc-errors.md), [principal](svc-principal.md)

## Tests

- [`backend/tests/test_tokens.py`](../../backend/tests/test_tokens.py)

## See also

- Feature guide: [connect-claude-code](../features/connect-claude-code.md)
- [ADR-0003](../adr/0003-authenticate-with-sessions-and-personal-tokens.md)
- [Architecture](../architecture.md) and the [REST reference](../api/rest.md)
