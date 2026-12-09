from datetime import UTC, date, datetime, timedelta
from statistics import median

import pytest
from sqlalchemy import Column, Integer, MetaData, Table, insert, select, update

from app.db import UTCDateTime
from app.models.core import tickets
from app.routers import dashboard
from app.routers.dashboard import build_dashboard, find_ratings_table, week_start

from .conftest import NOW


@pytest.fixture
def at_now(monkeypatch):
    """Pins the dashboard's "now" to the day the test data was seeded."""
    monkeypatch.setattr(dashboard, "utcnow", lambda: NOW)


def all_tickets(engine):
    with engine.connect() as conn:
        return conn.execute(select(tickets)).all()


def test_weeks_start_on_monday_and_end_with_this_week(client, at_now):
    data = client.get("/api/dashboard").json()
    weeks = [date.fromisoformat(w["week_start"]) for w in data["weeks"]]
    assert len(weeks) == 13
    assert all(w.weekday() == 0 for w in weeks)
    assert weeks[-1] == week_start(NOW)
    assert weeks == sorted(weeks)

    short = client.get("/api/dashboard", params={"weeks": 4}).json()
    assert [w["week_start"] for w in short["weeks"]] == [w["week_start"] for w in data["weeks"][-4:]]


def test_weekly_volume_matches_the_tickets(client, engine, at_now):
    data = client.get("/api/dashboard").json()
    rows = all_tickets(engine)
    start = datetime.combine(date.fromisoformat(data["weeks"][0]["week_start"]), datetime.min.time(), UTC)

    for week in data["weeks"]:
        begin = datetime.combine(date.fromisoformat(week["week_start"]), datetime.min.time(), UTC)
        end = begin + timedelta(weeks=1)
        assert week["created"] == sum(begin <= r.created_at < end for r in rows)
        assert week["solved"] == sum(r.solved_at is not None and begin <= r.solved_at < end for r in rows)

    in_period = [r for r in rows if r.created_at >= start]
    assert data["totals"]["created"] == len(in_period) > 100
    assert data["totals"]["open_now"] == sum(r.status != "Solved" for r in rows)


def test_medians_by_priority_match_the_tickets(client, engine, at_now):
    data = client.get("/api/dashboard").json()
    start = datetime.combine(date.fromisoformat(data["weeks"][0]["week_start"]), datetime.min.time(), UTC)
    rows = [r for r in all_tickets(engine) if r.created_at >= start]

    assert [p["priority"] for p in data["priorities"]] == ["Urgent", "High", "Normal", "Low"]
    for stats in data["priorities"]:
        mine = [r for r in rows if r.priority == stats["priority"]]
        replies = [(r.first_answered_at - r.created_at).total_seconds() / 3600 for r in mine if r.first_answered_at]
        solves = [(r.solved_at - r.created_at).total_seconds() / 3600 for r in mine if r.solved_at]
        assert stats["answered"] == len(replies)
        assert stats["solved"] == len(solves)
        assert stats["median_first_reply_hours"] == pytest.approx(median(replies), abs=0.01)
        assert stats["median_solve_hours"] == pytest.approx(median(solves), abs=0.01)

    urgent = data["priorities"][0]
    assert (urgent["first_reply_target_hours"], urgent["solve_target_hours"]) == (1, 4)


def test_breaches_use_the_sla_targets(client, engine, at_now):
    data = client.get("/api/dashboard").json()
    start = datetime.combine(date.fromisoformat(data["weeks"][0]["week_start"]), datetime.min.time(), UTC)
    targets = {"Urgent": (1, 4), "High": (4, 24), "Normal": (8, 72), "Low": (24, 168)}

    def hours(a, b):
        return (b - a).total_seconds() / 3600

    rows = [r for r in all_tickets(engine) if r.created_at >= start]
    reply_late = [r for r in rows if hours(r.created_at, r.first_answered_at or NOW) > targets[r.priority][0]]
    solve_late = [r for r in rows if hours(r.created_at, r.solved_at or NOW) > targets[r.priority][1]]
    assert data["totals"]["first_reply_breaches"] == len(reply_late) > 0
    assert data["totals"]["solve_breaches"] == len(solve_late) > 0
    assert sum(w["first_reply_breaches"] for w in data["weeks"]) == len(reply_late)
    assert data["totals"]["open_past_target"] > 0


def test_an_answer_after_the_target_counts_as_a_breach(client, engine, at_now):
    created = NOW - timedelta(hours=10)
    with engine.begin() as conn:
        number = conn.execute(select(tickets.c.id).where(tickets.c.status == "Solved")).scalar()
        conn.execute(
            update(tickets)
            .where(tickets.c.id == number)
            .values(priority="Urgent", created_at=created, first_answered_at=created + timedelta(hours=2),
                    solved_at=created + timedelta(hours=3))
        )
    week = client.get("/api/dashboard").json()["weeks"][-1]
    before = week["first_reply_breaches"], week["solve_breaches"]

    with engine.begin() as conn:
        conn.execute(update(tickets).where(tickets.c.id == number).values(first_answered_at=created + timedelta(minutes=30)))
    week = client.get("/api/dashboard").json()["weeks"][-1]
    assert (week["first_reply_breaches"], week["solve_breaches"]) == (before[0] - 1, before[1])


def test_satisfaction_is_empty_until_ratings_exist(client, at_now):
    data = client.get("/api/dashboard").json()
    assert data["satisfaction_available"] is False
    assert data["totals"]["satisfaction"] is None
    assert all(w["satisfaction"] is None and w["ratings"] == 0 for w in data["weeks"])


def test_satisfaction_reads_a_ratings_table(engine):
    md = MetaData()
    ratings = Table(
        "test_ratings",
        md,
        Column("id", Integer, primary_key=True),
        Column("ticket_id", Integer),
        Column("rating", Integer),
        Column("created_at", UTCDateTime),
    )
    assert find_ratings_table([Table("other", MetaData(), Column("id", Integer))]) is None
    assert find_ratings_table(md.tables.values()) is ratings

    md.create_all(engine)
    with engine.begin() as conn:
        conn.execute(
            insert(ratings),
            [
                {"ticket_id": 1001, "rating": 5, "created_at": NOW - timedelta(hours=1)},
                {"ticket_id": 1002, "rating": 2, "created_at": NOW - timedelta(hours=2)},
                {"ticket_id": 1003, "rating": 4, "created_at": NOW - timedelta(weeks=1)},
            ],
        )
        data = build_dashboard(conn, NOW, 13, ratings)

    assert data.satisfaction_available
    assert data.weeks[-1].ratings == 2
    assert data.weeks[-1].satisfaction == 3.5
    assert data.weeks[-2].satisfaction == 4
    assert data.totals.ratings == 3
    assert data.totals.satisfaction == pytest.approx(11 / 3, abs=0.01)


def test_weeks_must_be_in_range(client):
    assert client.get("/api/dashboard", params={"weeks": 0}).status_code == 422
    assert client.get("/api/dashboard", params={"weeks": 53}).status_code == 422


def test_satisfaction_uses_when_it_was_rated(engine):
    md = MetaData()
    surveys = Table(
        "test_surveys",
        md,
        Column("id", Integer, primary_key=True),
        Column("ticket_id", Integer),
        Column("rating", Integer, nullable=True),
        Column("created_at", UTCDateTime),
        Column("rated_at", UTCDateTime, nullable=True),
    )
    md.create_all(engine)
    with engine.begin() as conn:
        conn.execute(
            insert(surveys),
            [
                # Link made two weeks ago, rated this week.
                {"ticket_id": 1001, "rating": 5, "created_at": NOW - timedelta(weeks=2), "rated_at": NOW},
                # Not rated yet.
                {"ticket_id": 1002, "rating": None, "created_at": NOW - timedelta(hours=1), "rated_at": None},
            ],
        )
        data = build_dashboard(conn, NOW, 13, find_ratings_table(md.tables.values()))

    assert data.weeks[-1].ratings == 1
    assert data.weeks[-1].satisfaction == 5
    assert data.weeks[-3].ratings == 0
    assert data.totals.ratings == 1
