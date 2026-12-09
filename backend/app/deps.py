"""Request dependencies."""

from collections.abc import Iterator

from fastapi import Request
from sqlalchemy import Connection


def get_conn(request: Request) -> Iterator[Connection]:
    """A connection in a transaction that commits when the request succeeds."""
    with request.app.state.engine.begin() as conn:
        yield conn
