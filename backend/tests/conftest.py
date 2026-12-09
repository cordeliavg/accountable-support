import shutil
from datetime import UTC, datetime
from pathlib import Path

import pytest
from fastapi.testclient import TestClient

from app.db import make_engine
from app.main import create_app
from app.seed import reset_database

# A fixed "today", so tests that look at dates give the same answer every run.
NOW = datetime(2026, 12, 9, 12, 0, tzinfo=UTC)


@pytest.fixture(scope="session")
def seeded_template(tmp_path_factory) -> Path:
    path = tmp_path_factory.mktemp("template") / "support.db"
    engine = make_engine(path)
    reset_database(engine, now=NOW)
    engine.dispose()
    return path


@pytest.fixture
def engine(seeded_template, tmp_path):
    path = tmp_path / "support.db"
    shutil.copy(seeded_template, path)
    engine = make_engine(path)
    yield engine
    engine.dispose()


@pytest.fixture
def client(engine):
    with TestClient(create_app(engine)) as client:
        yield client
