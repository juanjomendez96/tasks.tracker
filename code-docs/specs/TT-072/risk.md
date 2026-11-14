---
title: "Risk analysis: TT-072"
summary: "Risk of TT-072: A draft is lost; A stale draft overwrites newer work; Several tabs disagree and 3 more."
type: "spec"
status: "done"
tags: ["spec", "tt-072"]
aliases: ["TT-072"]
related: []
updated: 2026-11-13
---

# Risk analysis: TT-072

_Status: G2 approved by the main session on the maintainer's behalf (2026-11-13). Class A screen._

### RISK-TT-072-01: A draft is lost
- **Hazard:** storage is blocked or full, or a draft exceeds the limits, so typed text is not kept without the person knowing.
- **Harm:** half-written work lost (the problem being fixed). **Severity:** minor  **Probability:** low  **Risk before mitigation:** tolerable
- **Control:** REQ-TT-072-12, REQ-TT-072-02, REQ-TT-072-01. **Residual risk:** acceptable.

### RISK-TT-072-02: A stale draft overwrites newer work
- **Hazard:** a draft started on old text is saved after someone (or Claude) changed the field.
- **Harm:** another person's text is replaced. **Severity:** moderate  **Probability:** medium  **Risk before mitigation:** unacceptable
- **Control:** REQ-TT-072-08 (draft never overwritten, change announced, "Save anyway"), REQ-TT-072-04. **Residual risk:** acceptable (the history still records both saves).

### RISK-TT-072-03: Several tabs disagree
- **Hazard:** two tabs edit the same draft; the last write wins, or a sync replaces text being typed.
- **Harm:** lost keystrokes. **Severity:** minor  **Probability:** low  **Risk before mitigation:** tolerable
- **Control:** REQ-TT-072-13 (a focused editor is never replaced). **Residual risk:** acceptable; last write wins is documented.

### RISK-TT-072-04: Draft text stays on a shared machine
- **Hazard:** unsaved text (possibly personal data) remains in `localStorage` after the person leaves.
- **Harm:** the next user of the browser profile could read it with developer tools. **Severity:** minor  **Probability:** low  **Risk before mitigation:** tolerable
- **Control:** per-username key and no UI path to another person's drafts (REQ-TT-072-01), 30-day expiry (REQ-TT-072-02), removal on delete (REQ-TT-072-14), deletion on explicit Sign out (REQ-TT-072-19), nothing sent to the server. **Residual risk:** acceptable; same exposure as the browser's own form restore.

### RISK-TT-072-05: Drafts and saved text are confused
- **Hazard:** a person believes a draft is saved (or the reverse), or cannot tell the two apart (colour only, low contrast).
- **Harm:** work thought saved but not. **Severity:** moderate  **Probability:** medium  **Risk before mitigation:** unacceptable
- **Control:** REQ-TT-072-05, REQ-TT-072-10, REQ-TT-072-09, REQ-TT-072-15. **Residual risk:** acceptable.

### RISK-TT-072-06: Breaking other editors, or colliding with TT-071
- **Hazard:** `Inline.tsx` is shared by column names, milestones and canvas groups, and TT-071 edits the same editors.
- **Harm:** regressions; merge conflicts. **Severity:** minor  **Probability:** medium  **Risk before mitigation:** tolerable
- **Control:** REQ-TT-072-18 (draft behaviour is opt-in by `draftKey`); small focused edits to `Inline.tsx`, the logic lives in `lib/drafts.ts`, `useDraft.ts` and `DraftParts.tsx`. **Residual risk:** acceptable.
