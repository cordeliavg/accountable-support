from datetime import UTC, datetime, timedelta

import pytest


def test_health(client):
    assert client.get("/api/health").json() == {"status": "ok"}


def test_list_returns_every_ticket_newest_first(client):
    rows = client.get("/api/tickets").json()
    assert len(rows) >= 140
    created = [r["created_at"] for r in rows]
    assert created == sorted(created, reverse=True)
    first = rows[0]
    assert set(first) >= {"number", "subject", "priority", "status", "contact", "organization", "assignee"}
    assert first["contact"]["email"].endswith(".example")


def test_search_matches_subject_customer_and_organization(client):
    by_org = client.get("/api/tickets", params={"q": "lantern"}).json()
    assert by_org and all(r["organization"]["name"] == "Lantern Hotels" for r in by_org)

    by_contact = client.get("/api/tickets", params={"q": "Priya"}).json()
    assert by_contact and all(r["contact"]["name"] == "Priya Nair" for r in by_contact)

    by_subject = client.get("/api/tickets", params={"q": "wi-fi"}).json()
    assert by_subject and all("wi-fi" in r["subject"].lower() for r in by_subject)

    assert client.get("/api/tickets", params={"q": "zzz-nothing"}).json() == []


def test_search_by_ticket_number(client):
    rows = client.get("/api/tickets", params={"q": "#1001"}).json()
    assert 1001 in [r["number"] for r in rows]


@pytest.mark.parametrize(
    ("param", "value", "field"),
    [("status", "Open", "status"), ("priority", "Urgent", "priority")],
)
def test_filter_by_status_and_priority(client, param, value, field):
    rows = client.get("/api/tickets", params={param: value}).json()
    assert rows and all(r[field] == value for r in rows)


def test_filters_take_several_values_and_combine(client):
    rows = client.get(
        "/api/tickets", params=[("status", "New"), ("status", "Open"), ("priority", "High"), ("priority", "Urgent")]
    ).json()
    assert rows
    assert all(r["status"] in ("New", "Open") and r["priority"] in ("High", "Urgent") for r in rows)


def test_filter_by_organization(client):
    orgs = client.get("/api/organizations").json()
    org = next(o for o in orgs if o["name"] == "Kestrel Freight")
    rows = client.get("/api/tickets", params={"organization_id": org["id"]}).json()
    assert rows and all(r["organization"]["id"] == org["id"] for r in rows)


def test_filter_by_assignee_and_unassigned(client):
    agent = client.get("/api/agents").json()[0]
    mine = client.get("/api/tickets", params={"assignee": agent["id"]}).json()
    assert mine and all(r["assignee"]["id"] == agent["id"] for r in mine)

    nobody = client.get("/api/tickets", params={"assignee": "unassigned"}).json()
    assert nobody and all(r["assignee"] is None for r in nobody)

    both = client.get("/api/tickets", params=[("assignee", agent["id"]), ("assignee", "unassigned")]).json()
    assert len(both) == len(mine) + len(nobody)

    assert client.get("/api/tickets", params={"assignee": "someone"}).status_code == 422


def test_sort_by_priority_uses_priority_order(client):
    rows = client.get("/api/tickets", params={"sort": "priority", "order": "desc"}).json()
    order = ["Urgent", "High", "Normal", "Low"]
    ranks = [order.index(r["priority"]) for r in rows]
    assert ranks == sorted(ranks)


def test_sort_by_status_uses_workflow_order(client):
    rows = client.get("/api/tickets", params={"sort": "status", "order": "asc"}).json()
    order = ["New", "Open", "Waiting on customer", "Solved"]
    ranks = [order.index(r["status"]) for r in rows]
    assert ranks == sorted(ranks)


@pytest.mark.parametrize(
    ("sort", "key"),
    [
        ("number", lambda r: r["number"]),
        ("subject", lambda r: r["subject"].lower()),
        ("customer", lambda r: r["contact"]["name"].lower()),
        ("organization", lambda r: r["organization"]["name"].lower()),
        ("updated_at", lambda r: r["updated_at"]),
    ],
)
def test_sort_columns(client, sort, key):
    rows = client.get("/api/tickets", params={"sort": sort, "order": "asc"}).json()
    values = [key(r) for r in rows]
    assert values == sorted(values)


def test_unassigned_sort_last(client):
    rows = client.get("/api/tickets", params={"sort": "assignee", "order": "asc"}).json()
    names = [r["assignee"]["name"] if r["assignee"] else None for r in rows]
    first_none = names.index(None)
    assert all(n is None for n in names[first_none:])


def test_unknown_sort_is_rejected(client):
    assert client.get("/api/tickets", params={"sort": "password"}).status_code == 422


def test_directory(client):
    assert len(client.get("/api/agents").json()) == 4
    assert len(client.get("/api/organizations").json()) == 24
    contacts = client.get("/api/contacts").json()
    assert {"Sam Carter", "Yuki Tanaka"} <= {c["name"] for c in contacts}
    assert all(c["organization_name"] for c in contacts)


def new_ticket(client, **overrides):
    contact = next(c for c in client.get("/api/contacts").json() if c["name"] == "Ines Moreau")
    agent = client.get("/api/agents").json()[0]
    body = {
        "subject": "  Till won't open  ",
        "contact_id": contact["id"],
        "priority": "High",
        "assignee_id": agent["id"],
        "message": "The till drawer won't open since the update.",
        **overrides,
    }
    return client.post("/api/tickets", json=body)


def test_add_ticket(client):
    before = len(client.get("/api/tickets").json())
    response = new_ticket(client)
    assert response.status_code == 201
    ticket = response.json()
    assert ticket["subject"] == "Till won't open"
    assert ticket["status"] == "New"
    assert ticket["priority"] == "High"
    assert ticket["organization"]["name"] == "Bluebird Bakery"
    assert ticket["first_answered_at"] is None
    created = datetime.fromisoformat(ticket["created_at"])
    assert abs(created - datetime.now(UTC)) < timedelta(minutes=1)

    rows = client.get("/api/tickets").json()
    assert len(rows) == before + 1
    assert rows[0]["number"] == ticket["number"]
    assert ticket["number"] > 1001
    assert client.get(f"/api/tickets/{ticket['number']}").json() == ticket


def test_added_ticket_starts_its_timeline(client, engine):
    from sqlalchemy import select

    from app.models.core import ticket_events

    number = new_ticket(client).json()["number"]
    with engine.connect() as conn:
        events = conn.execute(select(ticket_events).where(ticket_events.c.ticket_id == number)).all()
    kinds = [e.kind for e in events]
    assert kinds == ["customer_message", "assignee_change"]
    assert events[0].body == "The till drawer won't open since the update."


def test_add_ticket_without_assignee(client):
    ticket = new_ticket(client, assignee_id=None, priority="Low").json()
    assert ticket["assignee"] is None


@pytest.mark.parametrize(
    "overrides",
    [
        {"subject": "   "},
        {"message": ""},
        {"priority": "Whenever"},
        {"contact_id": 99999},
        {"assignee_id": 99999},
    ],
)
def test_add_ticket_rejects_bad_input(client, overrides):
    assert new_ticket(client, **overrides).status_code == 422


def test_missing_ticket(client):
    assert client.get("/api/tickets/1").status_code == 404


def test_changes_are_kept_after_restart(engine):
    from fastapi.testclient import TestClient

    from app.main import create_app

    with TestClient(create_app(engine)) as client:
        number = new_ticket(client).json()["number"]
    with TestClient(create_app(engine)) as client:
        assert client.get(f"/api/tickets/{number}").status_code == 200
