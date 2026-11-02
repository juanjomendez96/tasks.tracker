# Checklists

Screening questions, not a substitute for the organization's procedures. A "yes" means: analyze it in `risk.md` and, where a control is needed, write it as a requirement.

## EARS requirement patterns
Each requirement is one sentence with "shall", one behavior, and an observable result.

| Pattern | Template |
|---|---|
| Ubiquitous | The `<system>` shall `<response>`. |
| Event-driven | WHEN `<trigger>`, the `<system>` shall `<response>`. |
| State-driven | WHILE `<state>`, the `<system>` shall `<response>`. |
| Unwanted behavior | IF `<unwanted condition>`, THEN the `<system>` shall `<response>`. |
| Optional feature | WHERE `<feature is included>`, the `<system>` shall `<response>`. |

Reject words that cannot be tested: "fast", "user-friendly", "secure", "appropriate", "etc.". Replace them with a number or an observable condition.

## Safety (ISO 14971)
- Can the change alter a clinical output, calculation, alarm, threshold, unit or display of a measured value?
- Can it delay, hide or misroute information a clinician or patient relies on?
- What happens on invalid input, missing data, timeouts, partial failure or concurrent use?
- Does it change a default, a limit, or a unit conversion?
- For each hazard: sequence of events → hazardous situation → harm; estimate severity and probability; choose a control in this order: inherent safety by design, protective measure, information for safety.

## Security (ISO 27001)
- Authentication and authorization: who can call the new behavior, and is that checked server-side?
- Input handling: injection, deserialization, path traversal, file uploads.
- Secrets: none in code, config or logs; loaded from the approved secret store.
- Logging: security-relevant events are logged; personal data is not.
- Exposure: new endpoints, ports, outbound calls or third-party services.
- Dependencies (SOUP): known vulnerabilities, maintenance status, license.

## Privacy (GDPR)
- Which personal data fields are collected, stored, shared, exported or deleted? Is any of it health data (Art. 9 special category)?
- Lawful basis and, for health data, the Art. 9(2) condition. If unclear, ask the user; do not invent one.
- Data minimization: is every field needed for the requirement? Drop the rest (YAGNI applies to data too).
- Retention and deletion; data subject rights (access, rectification, erasure) still work.
- Transfers outside the EEA, new processors.
- DPIA trigger: large-scale processing of health data, systematic monitoring, new technology. If triggered or changed, flag it for the DPO.
- Test data is synthetic. Never copy production records into fixtures.

## Data integrity (GxP, ALCOA+)
For any record that supports a regulated decision or is kept as evidence:
- **Attributable**: who created or changed it is recorded.
- **Legible** and **Original**: stored in a durable, readable form; the original is kept.
- **Contemporaneous**: timestamped when the action happens, from a trusted clock.
- **Accurate**: validated input; no silent rounding or truncation.
- **Complete, Consistent, Enduring, Available**: changes are appended to an audit trail (old value, new value, who, when, why), never overwritten; records survive restarts and migrations and can be retrieved for review.
- Electronic signatures, where used, are bound to the record and the signer and cannot be copied.

## SOUP (IEC 62304)
- Name and exact version; why it is needed; what requirements depend on it.
- Known anomalies relevant to this use; how failures are detected or contained.
