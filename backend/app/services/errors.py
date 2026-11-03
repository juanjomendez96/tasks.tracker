class NotFound(Exception):
    pass


class Invalid(Exception):
    pass


class Forbidden(Exception):
    """The caller is known but their role does not allow this."""


class Unauthenticated(Exception):
    """No valid credentials."""
