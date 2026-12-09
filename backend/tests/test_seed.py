from collections import Counter
from datetime import timedelta

from sqlalchemy import func, select

from app.models.core import agents, contacts, organizations, ticket_events, tickets
from app.seed import reset_database
from app.seed.core_content import ORGANIZATIONS
from tests.conftest import NOW


def test_sample_customers_and_team(engine):
    with engine.connect() as conn:
        orgs = conn.execute(select(organizations.c.name)).scalars().all()
        assert sorted(orgs) == sorted(o[0] for o in ORGANIZATIONS)
        assert len(orgs) == 24
        assert conn.execute(select(func.count()).select_from(agents)).scalar() == 4
        emails = conn.execute(select(contacts.c.email)).scalars().all()
        assert all(e.endswith(".example") for e in emails)
        main = conn.execute(select(contacts.c.email).where(contacts.c.name == "Tomás Reyes")).scalar()
        assert main == "tomas.reyes@tallgrassfoods.example"


def test_about_150_tickets_over_three_months_at_every_status_and_priority(engine):
    with engine.connect() as conn:
        rows = conn.execute(select(tickets)).all()
    assert 140 <= len(rows) <= 160
    assert {r.status for r in rows} == {"New", "Open", "Waiting on customer", "Solved"}
    assert {r.priority for r in rows} == {"Low", "Normal", "High", "Urgent"}
    assert all(NOW - timedelta(days=92) <= r.created_at <= NOW for r in rows)
    assert any(r.assignee_id is None for r in rows)
    assert min(r.id for r in rows) == 1001


def test_ticket_dates_agree_with_their_timeline(engine):
    with engine.connect() as conn:
        ticket_rows = {r.id: r for r in conn.execute(select(tickets))}
        events = conn.execute(select(ticket_events).order_by(ticket_events.c.created_at)).all()
    by_ticket: dict[int, list] = {}
    for e in events:
        by_ticket.setdefault(e.ticket_id, []).append(e)

    for number, t in ticket_rows.items():
        timeline = by_ticket[number]
        assert timeline[0].kind == "customer_message"
        assert timeline[0].created_at == t.created_at
        assert all(e.created_at <= NOW for e in timeline)
        replies = [e for e in timeline if e.kind == "reply"]
        assert t.first_answered_at == (replies[0].created_at if replies else None)
        if t.status == "Solved":
            assert t.solved_at is not None and t.solved_at > t.created_at
        else:
            assert t.solved_at is None
        if t.status == "New":
            assert not replies
        statuses = [e.new_value for e in timeline if e.kind == "status_change"]
        assert (statuses[-1] if statuses else "New") == t.status
        assert t.updated_at == timeline[-1].created_at


def test_timeline_has_every_kind_of_entry(engine):
    with engine.connect() as conn:
        kinds = Counter(conn.execute(select(ticket_events.c.kind)).scalars())
    assert set(kinds) == {"customer_message", "reply", "note", "status_change", "priority_change", "assignee_change"}


def test_dates_follow_today(tmp_path):
    from app.db import make_engine

    later = NOW + timedelta(days=30)
    engine = make_engine(tmp_path / "later.db")
    reset_database(engine, now=later)
    with engine.connect() as conn:
        newest = conn.execute(select(func.max(tickets.c.created_at))).scalar()
    engine.dispose()
    assert later - timedelta(days=1) < newest <= later
