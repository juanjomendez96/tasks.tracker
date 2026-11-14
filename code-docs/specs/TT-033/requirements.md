---
title: "Requirements: TT-033"
summary: "Requirements of TT-033: Copy with the Clipboard API; Fallback without a secure context; Never a silent failure and 2 more."
type: "spec"
status: "done"
tags: ["spec", "tt-033"]
aliases: ["TT-033"]
related: []
updated: 2026-11-06
---

# Requirements: TT-033

_EARS wording. Status: G2 approved (relayed, 2026-11-06). Total: 5 requirements._

### REQ-TT-033-01: Copy with the Clipboard API
- **Statement:** WHEN a Copy button is activated AND `navigator.clipboard.writeText` is available and succeeds, the application shall put exactly the button's value on the clipboard and show "Copied" on the button for about 1.5 seconds.
- **Type:** functional
- **Source:** ticket, acceptance criterion 1
- **Acceptance criteria:**
  - On `localhost` with clipboard permissions granted, `navigator.clipboard.readText()` returns the value after the click, and the button's text or accessible name says "Copied".

### REQ-TT-033-02: Fallback without a secure context
- **Statement:** WHEN a Copy button is activated AND `navigator.clipboard` is missing or its write fails, the application shall copy the value through a temporary text area and `document.execCommand("copy")`, placed inside the button's own container (so it works inside a modal dialog), and shall remove the text area afterwards.
- **Type:** functional
- **Source:** ticket, comment (cause confirmed), acceptance criterion 1
- **Acceptance criteria:**
  - With `navigator.clipboard` removed before the page loads, the clipboard read back from another page of the same context holds the value; this is checked for a button on a page (Tokens) and one in a dialog (Credentials).
  - No text area with the value is left in the DOM after the click.

### REQ-TT-033-03: Never a silent failure
- **Statement:** IF neither method copies the value, THEN the application shall say "Press Ctrl+C (⌘C on a Mac) to copy" next to the button and show a read-only field holding exactly the value, focused and fully selected.
- **Type:** usability
- **Source:** ticket, acceptance criterion 2; scope.md D2
- **Acceptance criteria:**
  - With `navigator.clipboard` removed and `document.execCommand` returning false, the message is visible, the field has focus, and its selection equals the value.

### REQ-TT-033-04: Every copy place copies its shown value
- **Statement:** The recovery codes' "Copy all", the new personal token's "Copy", the task key in the task dialog, and the session id and resume command on the Sessions page shall copy through the shared copy behaviour of REQ-TT-033-01 to 03, each copying exactly the value it shows.
- **Type:** functional
- **Source:** ticket, "Where copy is used today"
- **Acceptance criteria:**
  - Recovery codes: the codes joined by a newline, in the shown order.
  - Token: the token shown under "New token".
  - Task key: e.g. `TT-001`.
  - Sessions: the session id; `claude --resume <id>`.

### REQ-TT-033-05: Copy the new user's credentials
- **Statement:** WHEN an application admin has created a user or reset a password, the credentials panel shall offer a Copy button that copies `Username: <username>` and `Temporary password: <password>` on two lines.
- **Type:** functional
- **Source:** ticket, "Add a Copy button to Credentials"; scope.md D1
- **Acceptance criteria:**
  - After New user and after Reset password, the clipboard holds those two lines with the shown values.
