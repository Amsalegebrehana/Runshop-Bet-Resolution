"""Service-level errors, mapped to HTTP status codes by the API layer."""


class NotFound(Exception):
    """A requested fixture, trader or result does not exist (404)."""
