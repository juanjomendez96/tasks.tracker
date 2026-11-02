# SaMD project configuration

_Read by the `sdd` skill at the start of every change. Fill in every field; the skill never guesses a safety class._

## Product
- **Name:** <product name>
- **Intended use:** <one or two sentences from the regulatory intended-use statement>
- **Regulatory context:** <e.g. EU MDR class IIa, FDA 510(k), not yet classified>

## Software items
| Item | Path(s) | IEC 62304 safety class | Notes |
|---|---|---|---|
| <item name> | `src/<path>/` | <A, B or C> | <why this class> |

## Data categories
| Category | Examples | Personal data (GDPR) | Special category (health) | GxP record |
|---|---|---|---|---|
| <category> | <fields> | <yes/no> | <yes/no> | <yes/no> |

## Commands
- **Run tests:** `<e.g. pytest -q>`
- **Lint / static analysis:** `<e.g. ruff check .>`
- **Test directories:** `<e.g. tests/>`

## Approver roles
| Gate | What is approved | Role |
|---|---|---|
| G1 | Scope | <e.g. Product owner> |
| G2 | Requirements and risk | <e.g. Product owner + Risk manager> |
| G3 | Design | <e.g. Tech lead> |
| G4 | Release review | <e.g. QA / Regulatory> |
