from enum import Enum
from typing import Any


def apply_changes(row: Any, changes: dict[str, Any]) -> None:
    """Copy validated fields onto an ORM row, storing enums as their plain string value."""
    for key, value in changes.items():
        setattr(row, key, value.value if isinstance(value, Enum) else value)
