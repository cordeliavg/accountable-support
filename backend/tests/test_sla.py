from datetime import UTC, datetime, timedelta

import pytest

from app import sla
from tests.conftest import NOW

CREATED = datetime(2026, 12, 1, 9, 0, tzinfo=UTC)


@pytest.fixture
def frozen(monkeypatch):
    """Holds the SLA clocks at the same "today" the sample data was made for."""
    monkeypatch.setattr(sla, "utcnow", lambda: NOW)


@pytest.mark.parametrize(
    ("priority", "reply", "solve"),
    [("Urgent", 1, 4), ("High", 4, 24), ("Normal", 8, 72), ("Low", 24, 168)],
)
def test_targets_by_priority(priority, reply, solve):
    result = sla.ticket_sla(priority, CREATED, None, None, now=CREATED)
    assert result.first_reply.target_hours == reply
    assert result.first_reply.due_at == CREATED + timedelta(hours=reply)
    assert result.solve.target_hours == solve
    assert result.solve.due_at == CREATED + timedelta(hours=solve)


def test_clock_runs_then_gets_close_then_breaches():
    def state(hours_later: float) -> str:
        return sla.ticket_sla("High", CREATED, None, None, now=CREATED + timedelta(hours=hours_later)).first_reply.state

    assert state(0) == "running"
    assert state(2.9) == "running"
    assert state(3) == "close"  # less than a quarter of the 4 hours left
    assert state(3.99) == "close"
    assert state(4) == "breached"


def test_clocks_run_in_calendar_hours_and_dont_pause():
    # Created on a Friday evening; a Normal ticket's 3 days end on Monday evening, weekend included.
    friday = datetime(2026, 12, 4, 18, 0, tzinfo=UTC)
    result = sla.ticket_sla("Normal", friday, None, None, now=friday)
    assert result.solve.due_at == datetime(2026, 12, 7, 18, 0, tzinfo=UTC)


def test_a_reply_in_time_meets_the_target_and_stops_the_clock():
    replied = CREATED + timedelta(minutes=50)
    result = sla.ticket_sla("Urgent", CREATED, replied, None, now=CREATED + timedelta(days=1))
    assert result.first_reply.state == "met"
    assert result.first_reply.done_at == replied
    assert result.solve.state == "breached"
    assert result.breached


def test_a_late_reply_stays_breached():
    result = sla.ticket_sla("Urgent", CREATED, CREATED + timedelta(hours=2), CREATED + timedelta(hours=3))
    assert result.first_reply.state == "breached"
    assert result.solve.state == "met"
    assert result.breached


def test_solving_without_a_reply_stops_both_clocks():
    solved = CREATED + timedelta(minutes=30)
    result = sla.ticket_sla("Urgent", CREATED, None, solved, now=CREATED + timedelta(days=30))
    assert result.first_reply.state == "met"
    assert result.solve.state == "met"
    assert not result.breached and not result.close


def test_targets_endpoint(client):
    rows = client.get("/api/sla/targets").json()
    assert rows == [
        {"priority": "Urgent", "first_reply_hours": 1, "solve_hours": 4},
        {"priority": "High", "first_reply_hours": 4, "solve_hours": 24},
        {"priority": "Normal", "first_reply_hours": 8, "solve_hours": 72},
        {"priority": "Low", "first_reply_hours": 24, "solve_hours": 168},
    ]


def test_list_and_ticket_carry_their_sla(client, frozen):
    row = client.get("/api/tickets").json()[0]
    assert set(row["sla"]) == {"first_reply", "solve", "breached", "close"}
    assert set(row["sla"]["solve"]) == {"target_hours", "due_at", "close_at", "done_at", "state"}
    one = client.get(f"/api/tickets/{row['number']}").json()
    assert one["sla"] == row["sla"]


def test_sample_data_has_tickets_close_to_and_past_their_targets(client, frozen):
    rows = client.get("/api/tickets").json()
    unsolved = [r for r in rows if r["status"] != "Solved"]
    assert any(r["sla"]["close"] for r in unsolved)
    assert any(r["sla"]["breached"] for r in unsolved)
    assert any(not r["sla"]["breached"] for r in rows)


def test_filter_to_breached_tickets(client, frozen):
    everything = client.get("/api/tickets").json()
    breached = client.get("/api/tickets", params={"breached": "true"}).json()
    assert breached and len(breached) < len(everything)
    assert all(r["sla"]["breached"] for r in breached)
    assert {r["number"] for r in breached} == {r["number"] for r in everything if r["sla"]["breached"]}


def test_breached_filter_combines_with_others(client, frozen):
    rows = client.get("/api/tickets", params={"breached": "true", "status": "Open"}).json()
    assert rows and all(r["status"] == "Open" and r["sla"]["breached"] for r in rows)


def test_a_new_ticket_starts_its_clocks(client):
    contact = client.get("/api/contacts").json()[0]
    created = client.post(
        "/api/tickets",
        json={"subject": "Printer offline", "contact_id": contact["id"], "priority": "Urgent", "message": "Help"},
    ).json()
    assert created["sla"]["first_reply"]["state"] == "running"
    assert created["sla"]["first_reply"]["target_hours"] == 1
    assert not created["sla"]["breached"]


def test_dashboard_uses_the_same_targets_and_clocks(client, frozen, monkeypatch):
    from app.routers import dashboard

    monkeypatch.setattr(dashboard, "utcnow", lambda: NOW)
    data = client.get("/api/dashboard").json()
    targets = {t["priority"]: t for t in client.get("/api/sla/targets").json()}
    for p in data["priorities"]:
        assert p["first_reply_target_hours"] == targets[p["priority"]]["first_reply_hours"]
        assert p["solve_target_hours"] == targets[p["priority"]]["solve_hours"]

    # Open tickets past a target they still have to meet, as the ticket list counts them.
    unsolved = client.get("/api/tickets", params=[("status", s) for s in ("New", "Open", "Waiting on customer")]).json()
    pending_breached = [
        r
        for r in unsolved
        if r["sla"]["solve"]["state"] == "breached"
        or (r["sla"]["first_reply"]["done_at"] is None and r["sla"]["first_reply"]["state"] == "breached")
    ]
    assert data["totals"]["open_past_target"] == len(pending_breached)
