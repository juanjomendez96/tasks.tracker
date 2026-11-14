---
title: "ADR-0019: Adopt Pillow to check and re-encode images"
summary: "We add one runtime dependency, pinned exactly in backend/pyproject.toml:"
type: "adr"
status: "Accepted"
tags: ["adr", "decision"]
aliases: ["ADR-0019", "TT-071"]
related: []
updated: 2026-11-13
---

# ADR-0019: Adopt Pillow to check and re-encode images

- **Status:** Accepted
- **Date:** 2026-11-13
- **Change:** TT-071
- **Requirements:** REQ-TT-071-03, REQ-TT-071-04, REQ-TT-071-05
- **Risks:** RISK-TT-071-01, RISK-TT-071-02, RISK-TT-071-04, RISK-TT-071-10
- **Software items:** Backend API (class A)
- **Supersedes:** N/A

_Once Accepted, never edit this file except to set the status to `Superseded by ADR-NNNN` or `Deprecated`;
record a changed decision in a new ADR._

## Context
Uploaded images (TT-071) must be checked from their bytes, must lose their EXIF and other metadata, and
must not carry anything a browser could run. A magic-number check alone keeps metadata and bytes appended
after the image (polyglots). Stripping metadata by hand means parsing four container formats ourselves.

## Decision
We add one runtime dependency, pinned exactly in `backend/pyproject.toml`:

| Library | Version | Licence | Used for |
|---|---|---|---|
| Pillow | 13.0.0 | MIT-CMU | Decoding PNG, JPEG, GIF and WebP and writing a clean copy |

It was published on PyPI on 2026-10-16 (checked 2026-11-13), more than two weeks before the build. The
manylinux wheels bundle libjpeg-turbo, libpng, zlib and libwebp; nothing is installed in the image.

Use is limited to `services/images.py`: `Image.open(..., formats=["PNG", "JPEG", "GIF", "WEBP"])`, so no
other decoder is ever tried; pixel caps before `load()` and `Image.MAX_IMAGE_PIXELS`; decoding in a worker
thread; every stored image is a fresh encode of the pixels, the EXIF orientation applied and only the ICC
profile kept. The frontend adds no package.

## Alternatives considered
- Hand-written segment strippers (JPEG APP1, PNG chunks, RIFF chunks): our own parsers for untrusted input,
  and appended payloads survive unless each format's end is found exactly.
- `exiftool` or ImageMagick in the image: a system package and a much larger attack surface.
- Storing as sent: fails REQ-TT-071-05.
- Browser-side stripping only: the server cannot trust it.

## Consequences
- Pillow joins the SOUP list (`specs/TT-071/design.md`). It parses untrusted input, so its security
  releases must be followed and the pin raised; a new pin is a new release of this app.
- JPEG and WebP are re-compressed (quality 90): a small loss for photos; PNG and GIF stay lossless.
- Advisory check for 13.0.0, 2026-11-13: `pip-audit -r` (pillow==13.0.0) reports no known vulnerabilities,
  and the OSV database (`api.osv.dev`, PyPI `pillow` 13.0.0, which includes the GitHub advisories) lists none.
- Verification: see `specs/TT-071/verification.md`.
