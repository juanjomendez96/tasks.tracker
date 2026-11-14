---
title: "Requirements: TT-050"
summary: "Requirements of TT-050: The forecast timing guard measures the process's own CPU.."
type: "spec"
status: "done"
tags: ["spec", "tt-050"]
aliases: ["TT-050"]
related: []
updated: 2026-11-07
---

# Requirements: TT-050

_EARS wording. Status: G2 approved by the main session on the maintainer's behalf (delegation, 2026-11-07). Total: 1 requirement._

### REQ-TT-050-01: The forecast timing guard measures the process's own CPU time
- **Statement:** The forecast timing test shall measure each forecast request as the CPU time of the test process (which runs the app in-process) and keep the 3 s guard, so that time spent waiting for a CPU held by another process is not counted.
- **Type:** functional (verification)
- **Source:** ticket, Expected outcome
- **Acceptance criteria:**
  - The measuring helper reports less than 0.1 s for a coroutine that waits 0.3 s without working.
  - The helper reports at least 0.05 s for a coroutine that burns 0.1 s of CPU.
  - `test_forecasts_answer_within_a_second_on_1000_tasks` uses the helper and the 3 s limit.
