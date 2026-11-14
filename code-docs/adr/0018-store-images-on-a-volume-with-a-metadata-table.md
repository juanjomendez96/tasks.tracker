---
title: "ADR-0018: Store images on a volume, with a metadata table"
summary: "- Files live on a named Docker volume, images, mounted at /data/images in the api container (TRACKERIMAGESDIR), in both the development and the production compose files. - Each file is named by its row's random UUID. Nothing the."
type: "adr"
status: "Accepted"
tags: ["adr", "decision"]
aliases: ["ADR-0018", "TT-071"]
related: []
updated: 2026-11-13
---

# ADR-0018: Store images on a volume, with a metadata table

- **Status:** Accepted
- **Date:** 2026-11-13
- **Change:** TT-071
- **Requirements:** REQ-TT-071-01, REQ-TT-071-02, REQ-TT-071-16, REQ-TT-071-06, REQ-TT-071-09, REQ-TT-071-15
- **Risks:** RISK-TT-071-03, RISK-TT-071-05, RISK-TT-071-06, RISK-TT-071-08
- **Software items:** Backend API (class A), Database (class A), deployment (compose files, nginx)
- **Supersedes:** N/A

_Once Accepted, never edit this file except to set the status to `Superseded by ADR-NNNN` or `Deprecated`;
record a changed decision in a new ADR._

## Context
Tasks and ideas get images (TT-071). Until now every byte the app keeps is in Postgres. Images are larger
than everything else together and are read whole, so the maintainer chose at G1 (D1) to keep the files out
of the database, with a table that says whose each file is.

## Decision
- Files live on a named Docker volume, `images`, mounted at `/data/images` in the api container
  (`TRACKER_IMAGES_DIR`), in both the development and the production compose files.
- Each file is named by its row's random UUID. Nothing the client sends (name, type) reaches the path.
- The `images` table holds the owner (one task or one idea), the uploader, type, size and dimensions.
  Owner keys are `ON DELETE SET NULL`; `images.purge` removes ownerless rows and their files after every
  task, idea, board or project delete, and on each scheduler tick as a backstop.
- Files are served only by `GET /api/images/{id}`, which checks access through the owner's own service
  (`tasks.get_task`, `ideas.get_idea`). There is no static or public URL.

## Alternatives considered
- `bytea` in Postgres: simplest consistency, but backups and every read grow with the images.
- Object storage (S3, MinIO): another service to run for a local, single-host app.
- Serving the volume directly from nginx: no access check.
- `ON DELETE CASCADE` with file removal in each delete path: the cascade does not say which files to remove.

## Consequences
- A backup is the database plus the `images` volume. Restoring only one leaves broken images (rows without
  files) or unreachable files (files without rows); the README says so.
- A crash after a file is written and before its row is committed leaves an unreferenced file; it is never
  served (no row) and is small. A crash between a delete's commit and the file removal leaves an ownerless
  row that the next tick removes.
- One api process writes the volume; scaling to several hosts would need shared storage.
- Verification: see `specs/TT-071/verification.md`.
