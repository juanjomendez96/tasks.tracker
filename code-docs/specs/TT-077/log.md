---
title: "Activity log: TT-077"
summary: "Append-only record of the phases, gates and agent work of TT-077."
type: "spec"
status: "done"
tags: ["spec", "tt-077"]
aliases: ["TT-077"]
related: []
updated: 2026-11-14
---

# Activity log: TT-077

_Append-only._

| Timestamp (UTC) | Phase | Actor | Action | Artifact |
|---|---|---|---|---|
| 2026-11-14T08:41Z | 1 | maintainer (relayed by main session) | G1 approved: task description, decisions D1 to D7 | scope.md |
| 2026-11-14T09:30Z | 2+3 | claude (background agent) | Spec written: 14 requirements, 3 risks, design; awaiting G2+G3 | specs/TT-077/ |
| 2026-11-14T09:45Z | 2+3 | maintainer (relayed by main session) | G2+G3 approved, with changes: site tests in `e2e/site` on the e2e Playwright runner (no Vitest, hook and `make unit` unchanged); no `sharp`, PNGs served as they are; every preset font self-hosted; ADR-0020; exact pins matching the app; Lighthouse once at G4 | requirements.md, design.md, tasks.md, adr/0020 |
| 2026-11-14T11:30Z | 5 | claude (background agent) | Built test-first; reviewer findings fixed; Lighthouse run; awaiting G4 | verification.md |
