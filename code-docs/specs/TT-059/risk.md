---
title: "Risk analysis: TT-059"
summary: "Risk of TT-059: Probing for accounts through mentions; A notification shows a task the person may no longer see; Reading or marking someone else's notifications and 2 more."
type: "spec"
status: "done"
tags: ["spec", "tt-059"]
aliases: ["TT-059"]
related: []
updated: 2026-11-07
---

# Risk analysis: TT-059

_Status: G2 approved by the main session on the maintainer's behalf (delegation, 2026-11-07). Class A screen._

### RISK-TT-059-01: Probing for accounts through mentions
- **Category:** security (confidentiality)
- **Hazard / threat:** someone writes `@guess` in comments to learn which accounts exist or who can see a project.
- **Sequence of events:** a refusal, an error or a different answer for unknown, disabled or outside names.
- **Harm:** account enumeration.
- **Severity:** minor  **Probability:** medium  **Risk before mitigation:** acceptable
- **Control:** REQ-TT-059-02 (silent, same answer), REQ-TT-059-10 (the picker needs read access to the task)
- **Residual risk:** acceptable.

### RISK-TT-059-02: A notification shows a task the person may no longer see
- **Category:** security (access rights)
- **Hazard / threat:** a removed member still reads the task's title or key from an old notification.
- **Sequence of events:** the list copies task data without checking access at the time of reading.
- **Harm:** confidential task titles leak after access ends.
- **Severity:** minor  **Probability:** medium  **Risk before mitigation:** acceptable
- **Control:** REQ-TT-059-05, REQ-TT-059-04
- **Residual risk:** acceptable.

### RISK-TT-059-03: Reading or marking someone else's notifications
- **Category:** security (access rights)
- **Hazard / threat:** a person passes another person's notification ids, or Claude reads another person's list.
- **Sequence of events:** queries not limited to the caller.
- **Harm:** who mentioned whom leaks; someone's unread state is changed.
- **Severity:** minor  **Probability:** low  **Risk before mitigation:** acceptable
- **Control:** REQ-TT-059-04, REQ-TT-059-06, REQ-TT-059-09
- **Residual risk:** acceptable.

### RISK-TT-059-04: A live event reaches other people
- **Category:** security (confidentiality)
- **Hazard / threat:** a per-person event is broadcast to every stream (a project-less event goes to everyone today).
- **Sequence of events:** a notification published like a project-less event.
- **Harm:** other people learn that someone was mentioned, and when.
- **Severity:** minor  **Probability:** medium  **Risk before mitigation:** acceptable
- **Control:** REQ-TT-059-07
- **Residual risk:** acceptable.

### RISK-TT-059-05: Notifications kept forever
- **Category:** privacy (data minimisation)
- **Hazard / threat:** rows about who mentioned whom accumulate without limit.
- **Sequence of events:** no pruning.
- **Harm:** personal data kept longer than needed; the table grows.
- **Severity:** minor  **Probability:** high  **Risk before mitigation:** acceptable
- **Control:** REQ-TT-059-08
- **Residual risk:** acceptable (pruning pauses while `TRACKER_SCHEDULER=off`, as the reports do).
