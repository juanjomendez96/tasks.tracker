---
title: "Requirements: TT-071"
summary: "Requirements of TT-071: Upload an image to a task; Upload an image to an idea; The type comes from the bytes and 13 more."
type: "spec"
status: "done"
tags: ["spec", "tt-071"]
aliases: ["TT-071"]
related: []
updated: 2026-11-13
---

# Requirements: TT-071

_EARS wording. Status: G2 approved by the maintainer (2026-11-13). Total: 16 requirements._

### REQ-TT-071-01: Upload an image to a task
- **Statement:** WHEN a person who may comment on a task sends an image's bytes to `POST /api/tasks/{id}/images`, the system shall store a re-encoded copy under a new random id owned by that task, record one `image_added` row in the task's history naming the person and the channel, and answer 201 with the id, the URL `/api/images/{id}`, the content type, width, height and size in bytes.
- **Type:** functional
- **Source:** ticket "Adding images"; scope D1, D6, D8
- **Acceptance criteria:**
  - A reviewer's upload succeeds; the history reads "Added an image".
  - Neither the client's file name nor its `Content-Type` header is stored or used for the file's name or type.

### REQ-TT-071-02: Upload an image to an idea
- **Statement:** WHEN a person who may change an idea sends an image's bytes to `POST /api/ideas/{id}/images`, the system shall store it as in REQ-TT-071-01, owned by the idea, and record one `image_added` activity row for the idea.
- **Type:** functional
- **Source:** ticket; scope D4, D5, D6

### REQ-TT-071-03: The type comes from the bytes
- **Statement:** IF the uploaded bytes do not decode as a PNG, JPEG, GIF or WebP image, whatever the file name or `Content-Type` claims, THEN the system shall refuse the upload with 422 "Only PNG, JPEG, GIF or WebP images can be added", store nothing and record nothing.
- **Type:** security
- **Source:** ticket "Security"; scope D2
- **Acceptance criteria:**
  - SVG, HTML sent as `image/png`, plain text, BMP, TIFF, an empty body and a truncated PNG are each refused.

### REQ-TT-071-04: Size limits
- **Statement:** IF an upload's body is larger than 10 MB (10,485,760 bytes), whatever its Content-Length says, THEN the system shall refuse it with 413 as soon as the limit is passed; IF an image has more than 40,000,000 pixels per frame, more than 100,000,000 pixels over all its frames, or more than 500 frames, THEN the system shall refuse it with 422 before decoding the pixels; and the system shall decode at most two images at once.
- **Type:** security (availability)
- **Source:** scope D2; security review before G4
- **Acceptance criteria:**
  - 10 MB + 1 byte is 413, also under a false small Content-Length; a small PNG declaring 20000 x 20000 pixels is 422; a 1 x 1 animation of 501 frames is 422 "Animations can have at most 500 frames" and one of 500 is kept, in GIF and WebP; five uploads at once never decode more than two; nothing is stored when refused.

### REQ-TT-071-05: Metadata is removed
- **Statement:** WHEN an image is stored, the system shall keep only its re-encoded pixels (all frames for an animated GIF or WebP) and its ICC colour profile when that is at most 256 KB, after applying its EXIF orientation, so that no EXIF, XMP, comment or bytes after the image's end remain.
- **Type:** security (privacy)
- **Source:** ticket "Security"; scope D7
- **Acceptance criteria:**
  - A JPEG with GPS EXIF comes back with no EXIF and no `Exif` marker; a PNG with a `tEXt` chunk and appended HTML comes back without either; an orientation-6 photo comes back rotated.

### REQ-TT-071-06: Only people who can see the owner read an image
- **Statement:** WHEN a signed-in person or token asks for `GET /api/images/{id}`, the system shall return the image only if they may read its task (board roles included) or idea, and otherwise, and for an unknown id or an image whose owner is gone, answer the same 404 "image not found".
- **Type:** security (access control)
- **Source:** ticket "Viewing"; scope D1
- **Acceptance criteria:**
  - Members of every role and application auditors read it; an outsider, a person removed from the project, anyone but the owner on a personal project's image and an application admin without membership get 404; no credentials is 401; a personal token works as a bearer.
  - (Board roles cannot hide a board, they only change the role on it, so the read check is the task's own `get_task`.)

### REQ-TT-071-07: Images are served safely
- **Statement:** WHEN the system returns an image, it shall send the stored content type, `X-Content-Type-Options: nosniff`, `Content-Security-Policy: default-src 'none'; sandbox`, `Cache-Control: private, no-cache` and the image id as `ETag`; WHEN the request's `If-None-Match` names that ETag and access still holds, it shall answer 304 without the body.
- **Type:** security
- **Source:** risk RISK-TT-071-01, RISK-TT-071-03; security review before G4
- **Acceptance criteria:**
  - A matching `If-None-Match` is a 304; after the person is removed from the project the same request is a 404.

### REQ-TT-071-08: Who may upload
- **Statement:** IF a person who may only read a task (auditor), or may not change an idea (reviewer, auditor), uploads to it, THEN the system shall answer 403 and store nothing; IF they cannot see it, THEN 404; in both cases without reading the request body. An archived project follows the same rule as any other write there (archiving does not restrict writes).
- **Type:** security (access control)
- **Source:** scope D6; security review before G4

### REQ-TT-071-09: Deleting the owner deletes its images
- **Statement:** WHEN a task or an idea is deleted, directly or with its board or project, the system shall delete its image rows and files before answering, and a file it cannot remove shall never fail the committed delete (it is logged by id only); and WHEN the scheduler ticks, it shall delete any image row without an owner and its file, and any file in the image directory older than one hour that has no row.
- **Type:** functional (data, privacy)
- **Source:** ticket "Removing"
- **Acceptance criteria:**
  - After `DELETE` of the task, of the idea, of the board with `delete_tasks=true` and of the project, the files are gone from the volume and the URLs answer 404.
  - Removing the markdown reference (or the comment) deletes nothing.

### REQ-TT-071-10: Claude reads image URLs
- **Statement:** WHEN Claude calls `get_task` or `get_idea`, the system shall include `images`: each image of the task or idea, oldest first, with its absolute URL (`TRACKER_PUBLIC_URL` + `/api/images/{id}`), content type, width, height and size; and no MCP tool shall upload an image.
- **Type:** functional
- **Source:** scope D3

### REQ-TT-071-11: Adding an image while editing
- **Statement:** WHILE a task's description, output or new comment, or an idea's body, problem or outcome is being edited, WHEN the person pastes or drops an image file, or picks one with "Add image", the UI shall upload it to the task or idea and insert `![image](/api/images/<id>)` at the caret, show "Uploading image…" and keep Save disabled until it is done, and show the server's message when the upload is refused.
- **Type:** functional (UI)
- **Source:** ticket "Adding images"

### REQ-TT-071-12: Images in rendered markdown
- **Statement:** WHEN markdown is rendered, the UI shall show an image whose URL is `/api/images/<uuid>` inline, no wider than its column, and show any other image URL as a link without loading it.
- **Type:** functional (UI), security
- **Source:** ticket "Viewing"; scope D9
- **Acceptance criteria:**
  - After a reload the image is shown; `![x](https://example.com/x.png)` makes no request to example.com.

### REQ-TT-071-13: The lightbox
- **Statement:** WHEN a person clicks or presses Enter on an inline image, the UI shall open it at full size in a dialog that Escape and Close dismiss, without entering edit mode.
- **Type:** functional (UI)
- **Source:** ticket "Viewing"; scope D10

### REQ-TT-071-14: Phones pick a photo
- **Statement:** WHILE the screen is a phone's (< 768px), the "Add image" control shall be at least 44px and open the device's picker for PNG, JPEG, GIF or WebP files.
- **Type:** functional (UI)
- **Source:** ticket "Phones"

### REQ-TT-071-15: Storage and deployment
- **Statement:** WHEN the stack runs in development or production compose, the api shall keep image files on the named `images` volume, and the production web server shall pass bodies up to the 10 MB limit to the api on the two upload routes only (other routes keep nginx's default) and answer its own 413 in JSON; and WHEN migration 0024 runs, the `images` table shall match the model and be dropped on downgrade.
- **Type:** functional (data)
- **Source:** scope D1
- **Acceptance criteria:**
  - Both compose files mount `images` on the api; `nginx.conf` sets `client_max_body_size` above 10 MB only in the upload location, with a JSON 413; upgrade, downgrade, upgrade succeed and `alembic check` is clean.

### REQ-TT-071-16: Promoting an idea copies its images
- **Statement:** WHEN an idea is promoted to one or more tasks, the system shall copy each image owned by the idea that the copied text references (`/api/images/<id>`) to every new task as a new image row and a new file, and write the copies' URLs into that task's text, leaving images of other owners, and any whose file is missing, as they are (the promotion still succeeds).
- **Type:** functional (data)
- **Source:** maintainer at G2+G3 (scope D11)
- **Acceptance criteria:**
  - Promote, then delete the idea: the task's image still loads for the project's members and not for outsiders; deleting the task then removes the copy.
  - Only single-task promotion copies the idea's text (a split promotion writes "From idea: …"), so only it has images to copy.
