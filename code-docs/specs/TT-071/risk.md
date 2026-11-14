---
title: "Risk analysis: TT-071"
summary: "Risk of TT-071: Stored script through an uploaded file; Location and device data in photos; Reading an image of a task one cannot see and 7 more."
type: "spec"
status: "done"
tags: ["spec", "tt-071"]
aliases: ["TT-071"]
related: []
updated: 2026-11-13
---

# Risk analysis: TT-071

_Status: G2 approved by the maintainer (2026-11-13). Class A screen. ISO 27001 checklist: authentication and authorization (RISK-03, 09),
input handling and file uploads (RISK-01, 04, 06, 10), secrets (none added; no token or content in logs or
security events), logging (uploads are activity rows with ids only; no new security event), exposure (three
new routes behind `current_principal`, no new port or outbound call; D9 removes third-party image loads),
dependencies (Pillow, ADR-0019). GDPR: RISK-02, 05, 08._

### RISK-TT-071-01: Stored script through an uploaded file
- **Category:** security (integrity, XSS)
- **Hazard / threat:** an SVG, an HTML page renamed `.png`, or a polyglot (a valid image with HTML appended) is served from the app's origin and opened directly.
- **Sequence of events:** the type is taken from the name or header, or the bytes are stored as sent, or the browser sniffs the type.
- **Harm:** script runs with the person's session: their tasks read or changed.
- **Severity:** serious  **Probability:** medium  **Risk before mitigation:** not acceptable
- **Control:** REQ-TT-071-03 (decode, four types), REQ-TT-071-05 (re-encode: only pixels leave), REQ-TT-071-07 (stored type, nosniff, CSP sandbox)
- **Residual risk:** acceptable.

### RISK-TT-071-02: Location and device data in photos
- **Category:** privacy
- **Hazard / threat:** a phone photo carries GPS coordinates, device and time in EXIF or XMP.
- **Harm:** where someone lives or works leaks to everyone who can see the task.
- **Severity:** moderate  **Probability:** high  **Risk before mitigation:** not acceptable
- **Control:** REQ-TT-071-05
- **Residual risk:** acceptable (what the picture itself shows is the uploader's choice).

### RISK-TT-071-03: Reading an image of a task one cannot see
- **Category:** security (access rights, IDOR)
- **Hazard / threat:** an outsider, a person hidden from a board, or someone removed from a project loads an image by id or guesses ids.
- **Sequence of events:** a public or static URL, sequential ids, or a check that ignores board roles or personal projects.
- **Harm:** confidential screenshots leak.
- **Severity:** moderate  **Probability:** medium  **Risk before mitigation:** not acceptable
- **Control:** REQ-TT-071-06 (access through `tasks.get_task` / `ideas.get_idea`, one 404), REQ-TT-071-01 (random UUID ids)
- **Residual risk:** acceptable (a browser that already loaded an image may keep it in its private cache).

### RISK-TT-071-04: Exhausting memory, CPU or disk
- **Category:** security (availability)
- **Hazard / threat:** a very large body, a decompression bomb (tiny file, huge pixel count), a long animation, or many uploads.
- **Harm:** the api stalls or the disk fills; everyone's board stops.
- **Severity:** moderate  **Probability:** low  **Risk before mitigation:** acceptable
- **Control:** REQ-TT-071-04 (10 MB read cap, pixel caps before decoding), REQ-TT-071-15 (nginx limit), REQ-TT-071-08 (only members who may comment or edit); decoding runs in a worker thread so the event loop keeps serving.
- **Residual risk:** acceptable (no quota per person; every upload is in the history).

### RISK-TT-071-05: Images kept after their task or idea is deleted
- **Category:** privacy (erasure), data
- **Hazard / threat:** files stay on the volume after the task, idea, board or project is deleted.
- **Harm:** personal data kept without purpose; disk grows.
- **Severity:** minor  **Probability:** high  **Risk before mitigation:** not acceptable
- **Control:** REQ-TT-071-09, REQ-TT-071-16 (promoted tasks own their copies, so an idea's purge never breaks them)
- **Residual risk:** acceptable (a crash between the database commit and the file removal leaves a row without owner that the next scheduler tick removes; an upload that crashes before its row is written leaves a file without a row, see design).

### RISK-TT-071-06: Path traversal through the upload
- **Category:** security (input handling)
- **Hazard / threat:** a file name like `../../app/main.py` chooses where the file is written.
- **Harm:** code or data overwritten.
- **Severity:** serious  **Probability:** low  **Risk before mitigation:** not acceptable
- **Control:** REQ-TT-071-01 (the client's name is never used; the file is named by a server UUID)
- **Residual risk:** acceptable.

### RISK-TT-071-07: The browser loads images from elsewhere
- **Category:** security, privacy
- **Hazard / threat:** markdown such as `![](https://tracker.example/pixel)` makes every viewer's browser call a third party, or `![](/api/...)` makes it call an app route with the session cookie.
- **Harm:** viewers' IP addresses and viewing times leak; a GET with side effects would run.
- **Severity:** minor  **Probability:** medium  **Risk before mitigation:** acceptable
- **Control:** REQ-TT-071-12 (only `/api/images/<uuid>` is loaded, same origin)
- **Residual risk:** acceptable.

### RISK-TT-071-08: Images lost
- **Category:** data
- **Hazard / threat:** the production override resets the api's volumes, or backups cover only the database.
- **Harm:** images vanish while their markdown stays.
- **Severity:** minor  **Probability:** medium  **Risk before mitigation:** acceptable
- **Control:** REQ-TT-071-15; README says to back up the `images` volume with the database.
- **Residual risk:** acceptable.

### RISK-TT-071-09: Uploads by people who may not change the task
- **Category:** security (access rights)
- **Hazard / threat:** an auditor, an outsider or a cross-site form posts an image.
- **Harm:** unwanted content and history rows; disk use.
- **Severity:** minor  **Probability:** low  **Risk before mitigation:** acceptable
- **Control:** REQ-TT-071-08 (roles), the existing CSRF check on cookie writes (`X-CSRF-Token`).
- **Residual risk:** acceptable.

### RISK-TT-071-10: A flaw in the image decoder
- **Category:** security (SOUP)
- **Hazard / threat:** a crafted file triggers a bug in Pillow's decoders.
- **Harm:** crash or code execution in the api.
- **Severity:** serious  **Probability:** low  **Risk before mitigation:** acceptable
- **Control:** REQ-TT-071-03 (only the PNG, JPEG, GIF and WebP decoders are tried), REQ-TT-071-04 (caps), ADR-0019 (exact pin, upgrade on advisories).
- **Residual risk:** acceptable.
