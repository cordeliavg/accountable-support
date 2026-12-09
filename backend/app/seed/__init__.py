"""Sample data. Each feature adds its own module here with ORDER and seed(conn, ctx).

Modules run in ORDER, lowest first, so a feature can build on the core data.
"""

import random
import sys
from dataclasses import dataclass, field
from datetime import datetime
from typing import Any

from sqlalchemy import Connection, Engine

from app.db import metadata, utcnow
from app.discovery import import_submodules
from app.models import load_tables

SEED = 20261209


@dataclass
class SeedContext:
    """Shared by the seed modules: today's time, one random generator and what earlier modules made."""

    now: datetime
    rng: random.Random
    data: dict[str, Any] = field(default_factory=dict)


def seed_modules() -> list[Any]:
    modules = [m for m in import_submodules(sys.modules[__name__]) if hasattr(m, "seed")]
    return sorted(modules, key=lambda m: getattr(m, "ORDER", 100))


def fill(conn: Connection, now: datetime | None = None) -> SeedContext:
    ctx = SeedContext(now=now or utcnow(), rng=random.Random(SEED))
    for module in seed_modules():
        module.seed(conn, ctx)
    return ctx


def reset_database(engine: Engine, now: datetime | None = None) -> SeedContext:
    """Drops every table, creates them again and fills them with the sample data."""
    load_tables()
    metadata.drop_all(engine)
    metadata.create_all(engine)
    with engine.begin() as conn:
        return fill(conn, now)
