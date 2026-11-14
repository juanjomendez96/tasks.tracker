---
title: "Design: TT-062"
summary: "Status: G3 approved by the main session on the maintainer's behalf (delegation, 2026-11-07). No ADR: no runtime component, storage or architecture change."
type: "spec"
status: "done"
tags: ["spec", "tt-062"]
aliases: ["TT-062"]
related: []
updated: 2026-11-07
---

# Design: TT-062

_Status: G3 approved by the main session on the maintainer's behalf (delegation, 2026-11-07). No ADR: no
runtime component, storage or architecture change._

- `frontend/public/favicon.svg` (32×32 view box): a rounded square (`rx` 8) in `#e5533f`; three white cards
  (9×5, opacity 1, 0.75, 0.5) in a column on the left; a white tick (stroke 3.5, round caps) on the right.
- `scripts/make_favicon.py`: `rsvg-convert` to PNG at 16/32/48/180; packs 16/32/48 into an ICO of PNG entries
  (6-byte header, 16-byte entries); writes `favicon.ico` and `apple-touch-icon.png`.
- `index.html`: `<link rel="icon" type="image/svg+xml" href="/favicon.svg">`, `<link rel="alternate icon"
  href="/favicon.ico">`, `<link rel="apple-touch-icon" href="/apple-touch-icon.png">`.
- `components/ui/app-logo.tsx`: `AppLogo({ size })`, the same shapes with `fill="var(--accent)"` and
  `var(--accent-ink)`; `role="img"`, label "Tasks Tracker logo". Used by `Sidebar.tsx` (one spot serves open,
  rail and the phone's open sidebar), `SignIn.tsx`, `ChangePassword.tsx`.
- `docker-compose.yml`: the web service also mounts `./frontend/public` (a directory; `index.html` comes with the image, `make up` rebuilds it).

## Rejected alternatives
- `currentColor` only: the square needs two colours (accent and accent ink).
- An ICO packer dependency (Pillow): not installed on the host or in the containers; 30 lines of stdlib do it.
- Three columns of cards: too fine at 16 px.
