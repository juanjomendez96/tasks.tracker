"""Username spelling, kept apart so `auth` and `users` need not import each other."""


def normalize_username(value: str) -> str:
    return value.strip().lower()
