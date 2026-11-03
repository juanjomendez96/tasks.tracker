"""Analytics lists as CSV (TT-022): one writer, and the same item lists as the drill-downs.

A file is UTF-8 with a byte order mark (so spreadsheets read accents), comma separated, CRLF line ends
and RFC 4180 quoting (the standard `csv` module), with ISO 8601 dates. Text that a spreadsheet would run
as a formula is prefixed with a quote; numbers the system writes itself are left alone.
"""

import csv
import io
from datetime import date, datetime

FORMULA_START = ("=", "+", "-", "@", "\t", "\r")


def _cell(value) -> str | int | float:
    if value is None:
        return ""
    if isinstance(value, bool):
        return "true" if value else "false"
    if isinstance(value, (int, float)):
        return value
    if isinstance(value, (date, datetime)):
        return value.isoformat()
    text = str(value)
    return "'" + text if text.startswith(FORMULA_START) else text


def to_csv(header: list[str], rows) -> str:
    out = io.StringIO(newline="")
    writer = csv.writer(out, lineterminator="\r\n")
    writer.writerow(header)
    for row in rows:
        writer.writerow([_cell(v) for v in row])
    return "﻿" + out.getvalue()
