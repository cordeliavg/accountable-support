from fastapi.testclient import TestClient
from sqlalchemy import func, select

from app.db import make_engine
from app.main import create_app
from app.models.core import tickets
from app.seed_cli import main as seed_main


def test_new_database_is_filled_with_sample_data(tmp_path):
    engine = make_engine(tmp_path / "fresh.db")
    with TestClient(create_app(engine)) as client:
        assert len(client.get("/api/tickets").json()) >= 140
    engine.dispose()


def test_seed_asks_first(tmp_path, monkeypatch, capsys):
    path = tmp_path / "seed.db"
    monkeypatch.setenv("SUPPORT_DB_PATH", str(path))
    monkeypatch.setattr("builtins.input", lambda _prompt: "no")
    assert seed_main([]) == 1
    assert "Nothing changed" in capsys.readouterr().out
    assert not path.exists()


def test_seed_resets_after_yes(tmp_path, monkeypatch):
    path = tmp_path / "seed.db"
    monkeypatch.setenv("SUPPORT_DB_PATH", str(path))
    monkeypatch.setattr("builtins.input", lambda _prompt: "yes")
    assert seed_main([]) == 0
    engine = make_engine(path)
    with engine.connect() as conn:
        count = conn.execute(select(func.count()).select_from(tickets)).scalar()
    engine.dispose()
    assert 140 <= count <= 160
