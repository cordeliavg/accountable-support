"""Database engine, shared metadata and the UTC timestamp type."""

import os
from datetime import UTC, datetime
from pathlib import Path

from sqlalchemy import Connection, DateTime, Engine, Insert, MetaData, create_engine, event
from sqlalchemy.types import TypeDecorator

DEFAULT_DB_PATH = Path(__file__).resolve().parents[1] / "data" / "support.db"

metadata = MetaData()


class UTCDateTime(TypeDecorator[datetime]):
    """Stores datetimes in UTC and always gives them back timezone-aware."""

    impl = DateTime
    cache_ok = True

    def process_bind_param(self, value, dialect):
        if value is None:
            return None
        if value.tzinfo is None:
            raise ValueError("Timestamps must be timezone-aware")
        return value.astimezone(UTC).replace(tzinfo=None)

    def process_result_value(self, value, dialect):
        if value is None:
            return None
        return value.replace(tzinfo=UTC)


def utcnow() -> datetime:
    return datetime.now(UTC)


def db_path() -> Path:
    return Path(os.environ.get("SUPPORT_DB_PATH", DEFAULT_DB_PATH))


def make_engine(path: Path | None = None) -> Engine:
    path = path or db_path()
    path.parent.mkdir(parents=True, exist_ok=True)
    engine = create_engine(f"sqlite:///{path}", connect_args={"check_same_thread": False})

    @event.listens_for(engine, "connect")
    def _sqlite_pragmas(dbapi_connection, _record):
        cursor = dbapi_connection.cursor()
        cursor.execute("PRAGMA foreign_keys = ON")
        cursor.execute("PRAGMA journal_mode = WAL")
        cursor.close()

    return engine


def insert_id(conn: Connection, statement: Insert) -> int:
    """Runs an insert and returns the new row's id."""
    key = conn.execute(statement).inserted_primary_key
    assert key is not None
    return int(key[0])
