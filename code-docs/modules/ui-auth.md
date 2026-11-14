---
title: "features/auth"
summary: "Sign-in (password, then authenticator or recovery code, with enrolment), the forced password change, the account's Security page with personal tokens, and the notice before a session ends."
type: "module"
tags: ["module", "frontend", "feature"]
aliases: ["ui-auth", "auth UI"]
related: ["[[features/users-and-roles]]", "[[architecture]]"]
source: ["frontend/src/features/auth"]
updated: 2026-11-14
---

# frontend/src/features/auth

[Source](../../frontend/src/features/auth) · 6 files

## Responsibility

Sign-in (password, then authenticator or recovery code, with enrolment), the forced password change, the account's Security page with personal tokens, and the notice before a session ends.

## Files

| File | What it holds |
|---|---|
| [`ChangePassword.tsx`](../../frontend/src/features/auth/ChangePassword.tsx) | Exports `ChangePassword`. |
| [`PasswordForm.tsx`](../../frontend/src/features/auth/PasswordForm.tsx) | Exports `PasswordForm`. |
| [`SecuritySettings.tsx`](../../frontend/src/features/auth/SecuritySettings.tsx) | Exports `SecuritySection`, `SecuritySettings`. |
| [`SessionWarning.tsx`](../../frontend/src/features/auth/SessionWarning.tsx) | Exports `SessionWarning`. |
| [`SignIn.tsx`](../../frontend/src/features/auth/SignIn.tsx) | Exports `SignIn`. |
| [`Tokens.tsx`](../../frontend/src/features/auth/Tokens.tsx) | Exports `Tokens`. |

## Data and live updates

Server data goes through TanStack Query. Hooks and calls used here: `useInvalidating`, `useMe`, `useSignOut`, `useSignedIn`, `useTokens`, `changePassword`, `enrolConfirm`, `enrolStart`, `me`, `signIn`, `submitCode`. Changes made elsewhere arrive over SSE and invalidate those queries (`src/lib/sse.ts`), so the page redraws without a reload.

## Permissions

The UI only reads the answers: what a person may do comes from the server (`my_role`, `access`, `refused` and similar fields), and every action is checked again in the services. A control is hidden or disabled for convenience, never as the rule.

## Tests

- [`e2e/tests/sign-in.spec.ts`](../../e2e/tests/sign-in.spec.ts)
- [`e2e/tests/session-ended.spec.ts`](../../e2e/tests/session-ended.spec.ts)
- [`e2e/tests/tokens.spec.ts`](../../e2e/tests/tokens.spec.ts)

## See also

- Feature guide: [users-and-roles](../features/users-and-roles.md)
- [Architecture](../architecture.md)
