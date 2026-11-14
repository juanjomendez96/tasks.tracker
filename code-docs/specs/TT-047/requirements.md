---
title: "Requirements: TT-047"
summary: "Requirements of TT-047: The creator is the inventor by default; Only someone who can see the project can be the inventor; Each change of inventor is recorded and 5 more."
type: "spec"
status: "done"
tags: ["spec", "tt-047"]
aliases: ["TT-047"]
related: []
updated: 2026-11-07
---

# Requirements: TT-047

_EARS wording. Status: G2 approved by the main session on the maintainer's behalf (delegation, 2026-11-07). Total: 8 requirements._

### REQ-TT-047-01: The creator is the inventor by default
- **Statement:** WHEN an idea is created through REST, MCP `add_idea` or a canvas note without naming an inventor, the system shall store the creating person as its inventor and return `inventor` (username) and `inventor_id` with the idea.
- **Type:** functional
- **Source:** ticket "New ideas"; scope D4
- **Acceptance criteria:**
  - `POST /api/ideas` without `inventor_id` returns the caller as `inventor`; with `inventor_id: null` it is empty; with another member's id it is that person.
  - MCP `add_idea` without `inventor` names the token's owner; `GET /api/ideas` and `GET /api/ideas/{id}` return it.

### REQ-TT-047-02: Only someone who can see the project can be the inventor
- **Statement:** WHEN an idea is created or updated with an inventor, the system shall store it only if that person has an enabled account and is a member of the idea's project (any role; on a personal project only its owner), and otherwise shall refuse with 422 and one message that does not say whether the account exists.
- **Type:** functional, security
- **Source:** ticket "Who can be the inventor"; scope D1, D3
- **Acceptance criteria:**
  - Admin, editor, reviewer and auditor members can be named; an outsider, an application auditor without membership, a disabled account and an unknown id get the same 422; on a personal project anyone but the owner is refused.
  - `PATCH /api/ideas/{id}` with `inventor_id: null` clears it; a reviewer cannot change it (403, as for any idea edit).

### REQ-TT-047-03: Each change of inventor is recorded
- **Statement:** WHEN an idea's inventor really changes, the system shall add one `inventor_changed` activity row naming the new inventor (or none) and the person who changed it, and publish `idea.updated`.
- **Type:** functional
- **Source:** ticket "History"; scope D9
- **Acceptance criteria:**
  - Setting, changing and clearing each add one row; sending the same inventor again adds none; the project activity lists them.

### REQ-TT-047-04: An inventor who loses access stays
- **Statement:** WHILE an idea's inventor can no longer see its project (removed, or disabled), the system shall keep the inventor and return `inventor_access: false` with the idea, in the list and in the detail.
- **Type:** functional
- **Source:** ticket "Disabled or removed users"; scope D2
- **Acceptance criteria:**
  - After removal from the project the idea still names them with `inventor_access` false; while they are a member it is true.

### REQ-TT-047-05: Who can be picked
- **Statement:** WHEN a person who can read an idea asks for its inventor candidates, the system shall list exactly the enabled people REQ-TT-047-02 would accept, by username, and answer 404 for an idea they cannot see.
- **Type:** functional, security
- **Source:** ticket "Editing"; scope D8
- **Acceptance criteria:**
  - `GET /api/ideas/{id}/inventors` lists the members of every role, not outsiders, application auditors or disabled people; on a personal project only the owner.

### REQ-TT-047-06: Claude names the inventor
- **Statement:** WHEN Claude passes `inventor` to `add_idea` or `update_idea` (a username, `"me"`, or `""` for none), the system shall apply REQ-TT-047-02 and return `inventor` with the idea.
- **Type:** functional
- **Source:** ticket "API"; scope D7
- **Acceptance criteria:**
  - Username, `"me"` and `""` work on both tools; an unknown username gets the same refusal as a non-member; `update_idea` without `inventor` leaves it unchanged.

### REQ-TT-047-07: Existing ideas get their creator as inventor
- **Statement:** WHEN migration 0019 runs, the system shall set each existing idea's inventor to the acting user of its `created` activity row when that row names one, leave it empty otherwise, change no activity row, and round-trip on downgrade.
- **Type:** functional (data)
- **Source:** ticket "Migration"; scope D5
- **Acceptance criteria:**
  - An idea created by a user gets that user; one without a row or with a row without a user stays empty; the activity log checksum is unchanged; downgrade and upgrade succeed.

### REQ-TT-047-08: The inventor in the UI
- **Statement:** WHEN a person opens an idea, the dialog's Properties shall show an `Inventor` picker that lists the candidates and "No inventor", saves each change as one `PATCH`, and marks an inventor without access as "no access"; and each Ideas list row shall show `Idea by <username>` when it has an inventor.
- **Type:** functional (UI)
- **Source:** ticket "Editing", "Expected outcome"
- **Acceptance criteria:**
  - A new idea shows the creator in the dialog and on the list; picking another member updates both.
