---
title: "Requirements: TT-023"
summary: "Requirements of TT-023: Manage schedules; Only project admins; Runs happen on time, in the schedule's timezone and 9 more."
type: "spec"
status: "done"
tags: ["spec", "tt-023"]
aliases: ["TT-023"]
related: []
updated: 2026-11-03
---

# Requirements: TT-023

_EARS wording. Status: draft for gate G2. Total: 12 requirements._

### REQ-TT-023-01: Manage schedules
- **Statement:** WHEN a project admin creates, edits, pauses or deletes a report schedule, the system shall store it with its frequency, weekday or day, hour, timezone, tab, filters, retention and optional webhook URL.
- **Type:** functional
- **Source:** scope.md
- **Acceptance criteria:**
  - Weekly: weekday 1–7; monthly: day 1–28; hour 0–23; timezone a valid IANA name; retention 1–52 (default 12).
  - Deleting asks for confirmation in the UI and deletes its runs.

### REQ-TT-023-02: Only project admins
- **Statement:** IF the caller is not a project admin of the project, THEN the system shall refuse every schedule and run request (404 for non-members, 403 otherwise), decided in the service.
- **Type:** security
- **Source:** CLAUDE.md; RISK-TT-023-04 control
- **Acceptance criteria:**
  - Covers list, create, update, delete, runs, downloads and the report page.

### REQ-TT-023-03: Runs happen on time, in the schedule's timezone
- **Statement:** WHEN a schedule's next due time (in its timezone, across daylight-saving changes) has passed, the runner shall make one run within two minutes.
- **Type:** functional
- **Source:** scope.md; TT-016 D10
- **Acceptance criteria:**
  - With a test clock: due at 09:00 Europe/Madrid on Mondays, a run is made at the first tick at or after it, including the weeks of the DST change.

### REQ-TT-023-04: Exactly one run per due time
- **Statement:** WHILE several api processes run, the system shall make at most one run for each schedule and due time.
- **Type:** data integrity
- **Source:** scope.md R1; RISK-TT-023-02 control
- **Acceptance criteria:**
  - Two runners ticking at once produce one run (unique `(schedule_id, due_at)`, claim with `SKIP LOCKED`).

### REQ-TT-023-05: Missed runs
- **Statement:** WHEN the api starts after being down past one or more due times of a schedule, the runner shall make only the latest missed run and mark it late.
- **Type:** functional
- **Source:** scope.md R2
- **Acceptance criteria:**
  - Down across three weekly due times: one run, `late`, for the latest.

### REQ-TT-023-06: What a run stores
- **Statement:** WHEN a run is made, the system shall store the CSV files of the schedule's tab (TT-022 builder) and a JSON snapshot of the tab's numbers with the filters and the moment they were computed.
- **Type:** functional
- **Source:** scope.md; TT-016 D6
- **Acceptance criteria:**
  - The snapshot numbers equal the API's numbers for the same filters at that moment.
  - A failed run stores its status and a short reason without a stack trace or secret.

### REQ-TT-023-07: The run acts with the schedule owner's rights
- **Statement:** WHEN the runner makes a run, the system shall compute it as the schedule's creator, and IF that person is no longer a project admin or is disabled, THEN the run shall fail with that reason and the schedule shall pause.
- **Type:** security
- **Source:** RISK-TT-023-04 control
- **Acceptance criteria:**
  - Demoting or disabling the owner pauses the schedule at its next run.

### REQ-TT-023-08: Retention
- **Statement:** WHEN a schedule has more runs than its retention, the system shall delete the oldest runs and their files.
- **Type:** privacy
- **Source:** scope.md R3; RISK-TT-023-03 control
- **Acceptance criteria:**
  - Retention 3 and a fourth run: the oldest is gone.

### REQ-TT-023-09: Reports tab
- **Statement:** WHILE a project admin is on the Reports tab, the page shall list the schedules and their runs newest first, with download links for each CSV and an "Open report" link.
- **Type:** usability
- **Source:** scope.md; TT-016 D7 (a)
- **Acceptance criteria:**
  - Status (ok, late, failed with reason) and webhook result are visible per run.

### REQ-TT-023-10: A run opens as a printable page
- **Statement:** WHEN a person opens a run, the page shall show its snapshot (numbers, charts, filters, moment) in the same layout as the tab, printable with TT-022's print stylesheet.
- **Type:** usability
- **Source:** TT-016 D6
- **Acceptance criteria:**
  - The page reads only the stored snapshot, not live data.

### REQ-TT-023-11: Safe webhooks
- **Statement:** WHEN a webhook URL is saved or called, the system shall accept only `https://` URLs whose host does not resolve to a loopback, private, link-local, multicast or unspecified address, call it with a 5 s timeout, no redirects and at most 2 retries, and never write the URL to logs or events.
- **Type:** security
- **Source:** scope.md R4; RISK-TT-023-01 control
- **Acceptance criteria:**
  - `http://`, `https://127.0.0.1`, `https://10.0.0.5`, `https://[::1]`, `https://169.254.169.254` and a name resolving to a private address are refused, at save and again at send.
  - The URL is stored encrypted (`crypto.encrypt`) and shown masked in the UI.

### REQ-TT-023-12: What a webhook carries
- **Statement:** WHEN a run succeeds and its schedule has a webhook, the system shall POST a JSON body with the project, schedule name, tab, filters, 3 to 5 headline numbers and a link to the run, and nothing else.
- **Type:** privacy
- **Source:** scope.md R5; RISK-TT-023-03 control
- **Acceptance criteria:**
  - No task titles, no usernames, no per-person numbers in the body.
  - The result (status code or error kind) is stored on the run; a failure is a security event with ids only.
