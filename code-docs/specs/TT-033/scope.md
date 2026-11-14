---
title: "Scope: TT-033 Copy buttons copy, also over plain http"
summary: "Change type: bug fix (released as fix:, patch). Ticket: TT-033. Status: G1 approved (relayed, 2026-11-06). Shares one branch (fix/tt-033-036-copy-ports-ci-analytics) and one PR with TT-034, TT-035 and TT-036, at the maintainer's."
type: "spec"
status: "done"
tags: ["spec", "tt-033"]
aliases: ["TT-033"]
related: []
updated: 2026-11-06
---

# Scope: TT-033 Copy buttons copy, also over plain http

_Change type: bug fix (released as `fix:`, patch). Ticket: TT-033. Status: G1 approved (relayed, 2026-11-06)._
_Shares one branch (`fix/tt-033-036-copy-ports-ci-analytics`) and one PR with TT-034, TT-035 and TT-036, at the
maintainer's request, to save GitHub Actions minutes. Built third, after TT-034 and TT-036._

## Goal
Every Copy button puts exactly the shown value on the clipboard, on `localhost` and over plain http on a
LAN address; when copying is impossible the person is told and the text is ready for a manual copy.

## Problem report
- **Observed (maintainer, 2026-11-06):** Copy does nothing: the recovery codes' "Copy all", the new
  token's "Copy", the task key, the session id and resume command. Creating a user or resetting a
  password shows the temporary password with no Copy button at all.
- **Cause (confirmed by the maintainer, comment on TT-033):** the UI is opened over plain http on the
  LAN IP (`BIND_ADDRESS=0.0.0.0`), which is not a secure context, so `navigator.clipboard` is
  `undefined`. `SignIn.tsx:190` and `Tokens.tsx:38` swallow the `TypeError`; `TaskDialog.tsx:275`
  (`navigator.clipboard?.`) silently does nothing; `Sessions.tsx:46` throws an unhandled error.
- **Expected:** the value is on the clipboard and the button says "Copied"; if no method works, a
  message says to press Ctrl+C / ⌘C and the text is selected.
- **How to reproduce:** `BIND_ADDRESS=0.0.0.0` in `.env`, `make up`, open `http://<LAN IP>:5173` from
  another device (or the same Mac by its IP), create a personal token, press Copy, paste: nothing (or the
  previous clipboard). In a test: remove `navigator.clipboard` before the page loads.

## Decisions (proposals, to confirm at G1)
| # | Question | Options | Proposal |
|---|---|---|---|
| D1 | What the new Copy in `Credentials` (New user, Reset password) copies | (a) one button, both lines: `Username: <u>` newline `Temporary password: <p>`; (b) a button per value; (c) the password only | **(a)**: one action hands over everything the admin passes on; the values stay visible and selectable. |
| D2 | What the person sees when no copy method works | (a) the button reads "Copy failed", a note "Press Ctrl+C (⌘C on a Mac) to copy" appears and a read-only field holding the exact value is shown, focused and selected; (b) select the existing on-screen text (each of the five places would pass a ref to its text) | **(a)**: one shared component, no per-place wiring, and multi-line values (recovery codes) select as one block. |

## In scope
- `frontend/src/lib/clipboard.ts`: `copyText(text, near?)`: `navigator.clipboard.writeText` when it exists
  and succeeds, else a hidden `<textarea>` + `document.execCommand("copy")`; returns whether it worked.
- `frontend/src/components/ui/copy-button.tsx`: one `CopyButton` (icon, "Copy"/"Copied", `aria-label`,
  failure state of D2), used by the recovery codes (SignIn), the new token (Tokens), the task key
  (TaskDialog), `Copyable` in Sessions, and a new button in `Credentials` (Users) (D1).
- Playwright tests per place that read the clipboard back, one with `navigator.clipboard` removed (the
  fallback), one with both methods failing (the message); `evidence()` screenshots.
- README line on copying over plain http (LAN section); CLAUDE.md convention "copy through `CopyButton`".

## Out of scope
- HTTPS / TLS for LAN access (would make `navigator.clipboard` available, but is a deployment change).
- Copy buttons in new places beyond the five listed (e.g. markdown code blocks, task links).
- Reading from the clipboard (paste).
- A toast system for the message (the message sits next to the button).

## Affected software items
| Item | Safety class | How it is affected |
|---|---|---|
| Frontend (`lib/clipboard.ts`, `components/ui/copy-button.tsx`, SignIn, Tokens, TaskDialog, Sessions, Users) | A | Copy behaviour. |
| Backend, MCP, database | A | None. |

## Regulatory impact screen
| Question | Answer | Notes |
|---|---|---|
| Can this change affect patient safety or a clinical output? (ISO 14971) | no | Not a medical device. |
| Does it change how personal or health data is collected, stored, shared or deleted? (GDPR) | no | |
| Does it touch authentication, authorization, secrets, network exposure or logging? (ISO 27001) | yes | Secrets (tokens, recovery codes, temporary passwords) are put on the clipboard on request, as today on localhost; the fallback textarea must not stay in the DOM (RISK-TT-033-02). |
| Does it create, change or delete a GxP record or its audit trail? (ALCOA+) | no | |
| Does it add or update third-party software (SOUP)? (IEC 62304) | no | |
| Does it change user-facing behavior, labeling or instructions for use? | yes | New Copy in Credentials; failure message. |

## Safety impact
None.
