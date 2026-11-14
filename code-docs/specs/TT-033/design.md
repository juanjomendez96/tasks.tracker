---
title: "Design: TT-033"
summary: "Status: G2+G3 approved (relayed, 2026-11-06). D1 (a) and D2 (a) approved. No ADR, no SOUP."
type: "spec"
status: "done"
tags: ["spec", "tt-033"]
aliases: ["TT-033"]
related: []
updated: 2026-11-06
---

# Design: TT-033

_Status: G2+G3 approved (relayed, 2026-11-06). D1 (a) and D2 (a) approved. No ADR, no SOUP._

## Approach
- **`lib/clipboard.ts`** (no React):
  ```ts
  export async function copyText(text: string, near: HTMLElement = document.body): Promise<boolean> {
    try { if (navigator.clipboard) { await navigator.clipboard.writeText(text); return true; } } catch { /* fall back */ }
    const area = document.createElement("textarea");
    area.value = text; area.readOnly = true;
    area.style.cssText = "position:fixed;top:0;left:0;opacity:0;pointer-events:none";
    near.appendChild(area);
    try { area.focus(); area.select(); return document.execCommand("copy"); }
    catch { return false; }
    finally { area.remove(); }
  }
  ```
  `near` is the button's parent: inside a Radix dialog the text area is inside the focus trap, so
  `focus()` holds and `execCommand` copies the text area's selection (RISK-TT-033-01). The caller gets
  only a boolean.
  Note: when `writeText` rejects after an `await`, the fallback runs outside the user gesture in some
  browsers; `execCommand("copy")` is still allowed in Chromium and Safari for a short time after the
  click. If the e2e test shows otherwise, the fallback runs first when `window.isSecureContext` is false.
- **`components/ui/copy-button.tsx`**: `CopyButton({ value, label = "Copy", ariaLabel, size, variant, iconOnly, className })`
  built on the existing `Button`. States: idle (`Copy` icon + label), copied (`Check` + "Copied", 1.5 s,
  `aria-live="polite"` on the label), failed (D2): button reads "Copy failed"; below it a
  `<p role="status">Press Ctrl+C (⌘C on a Mac) to copy</p>` and a read-only `<textarea>` (rows = lines
  of the value, `aria-label="Text to copy"`) that is focused and selected on mount. `iconOnly` renders
  the small icon button the task key and Sessions use today (same classes, `aria-label` required).
- **Places:**
  - `SignIn.tsx` `RecoveryCodes`: `<CopyButton value={codes.join("\n")} label="Copy all" />`.
  - `Tokens.tsx`: `<CopyButton value={fresh} />`; `copied` state removed.
  - `TaskDialog.tsx`: the key button keeps its look (`{task.key}` + icon) through `CopyButton` with
    `children` = the key, `ariaLabel={`Task key ${task.key}. Click to copy`}`; `copied` state and effect removed.
  - `Sessions.tsx` `Copyable`: `<CopyButton iconOnly value={value} ariaLabel={label} />`.
  - `Users.tsx` `Credentials`: `<CopyButton value={`Username: ${username}\nTemporary password: ${password}`} />`.
- **Tests** (`e2e/tests/copy.spec.ts`, one file, seeded project, no real data):
  - Clipboard API per place: grant `clipboard-read`/`clipboard-write`, click, `navigator.clipboard.readText()`.
    Recovery codes need an enrolment: a fresh user created through the API (as `sign-in.spec.ts` does).
    The existing sessions test stays and covers the resume command.
  - Fallback: `page.addInitScript(() => Object.defineProperty(Navigator.prototype, "clipboard", { get: () => undefined }))`,
    click Copy on Tokens and on Credentials (in a dialog), read back with `readText()` in a second page
    of the same context without the init script. If headless Chromium does not share the execCommand
    write with `readText`, the test instead records `getSelection().toString()` in a `copy` event
    listener (the exact text the browser copies).
  - Failure: the same init script plus `document.execCommand = () => false`; the message is visible and
    the field is focused with its whole value selected.
  - `evidence(page, "copy-credentials")` (Credentials with "Copied") and `evidence(page, "copy-failed")`.

## Decisions
| Decision | Rationale | Rejected alternatives (one line each) | ADR |
|---|---|---|---|
| `execCommand("copy")` fallback | The only way to write the clipboard outside a secure context. | HTTPS for LAN: a deployment change, out of scope. | |
| Text area placed next to the button | Works inside dialog focus traps. | Append to `document.body`: Radix moves focus back into the dialog and the copy is empty. | |
| One `CopyButton` with an `iconOnly` form | Five places, one behaviour, one test target. | Only the helper, each place keeps its own button and state: five copies of the failure UI. | |
| Failure shows its own selected field (D2) | No per-place refs; multi-line selects as one block. | Select the on-screen text: each place passes a ref; lists (codes) select awkwardly. | |
| A clipboard library (e.g. `copy-to-clipboard`) | | New SOUP for twenty lines. | |

## Software items and interfaces
| Item | Change | Interface / contract | Requirements |
|---|---|---|---|
| `frontend/src/lib/clipboard.ts` | new | `copyText(text, near?) => Promise<boolean>` | REQ-TT-033-01, 02 |
| `frontend/src/components/ui/copy-button.tsx` | new | `CopyButton` props above | REQ-TT-033-01 to 03 |
| `features/auth/SignIn.tsx`, `features/auth/Tokens.tsx`, `features/board/TaskDialog.tsx`, `features/sessions/Sessions.tsx` | use `CopyButton` | | REQ-TT-033-04 |
| `features/admin/Users.tsx` | Copy in `Credentials` | | REQ-TT-033-05 |
| `e2e/tests/copy.spec.ts` | new | | REQ-TT-033-01 to 05 |

## SOUP changes
None.
