from sqlalchemy import select, update

from app.models.core import tickets
from app.models.satisfaction import satisfaction_surveys


def solved_ticket(client, rated: bool) -> int:
    rated_numbers = {r["ticket_number"] for r in client.get("/api/satisfaction/ratings").json()}
    rows = client.get("/api/tickets", params={"status": "Solved"}).json()
    return next(r["number"] for r in rows if (r["number"] in rated_numbers) == rated)


def open_ticket(client) -> int:
    return client.get("/api/tickets", params={"status": "Open"}).json()[0]["number"]


def test_sample_data_rates_most_solved_tickets(client, engine):
    solved = client.get("/api/tickets", params={"status": "Solved"}).json()
    ratings = client.get("/api/satisfaction/ratings").json()
    assert len(ratings) >= 0.7 * len(solved)
    assert {r["score"] for r in ratings} == {1, 2, 3, 4, 5}
    assert any(r["comment"] for r in ratings)
    solved_numbers = {t["number"] for t in solved}
    assert all(r["ticket_number"] in solved_numbers for r in ratings)
    rated_at = [r["rated_at"] for r in ratings]
    assert rated_at == sorted(rated_at, reverse=True)

    with engine.connect() as conn:
        rows = conn.execute(
            select(satisfaction_surveys.c.rated_at, tickets.c.solved_at).join(
                tickets, satisfaction_surveys.c.ticket_id == tickets.c.id
            )
        ).all()
    # Every solved ticket has a link, and nobody rated a ticket before it was solved.
    assert len(rows) == len(solved)
    assert all(r.rated_at is None or r.rated_at > r.solved_at for r in rows)


def test_solved_ticket_gives_a_link_the_customer_can_open(client):
    number = solved_ticket(client, rated=False)
    info = client.get(f"/api/tickets/{number}/satisfaction").json()
    assert info["link"].startswith("/satisfaction/")
    assert info["score"] is None
    # The same link every time.
    assert client.get(f"/api/tickets/{number}/satisfaction").json()["link"] == info["link"]

    token = info["link"].rsplit("/", 1)[1]
    survey = client.get(f"/api/satisfaction/{token}").json()
    assert survey["ticket_number"] == number
    assert survey["can_rate"] is True
    assert survey["score"] is None
    assert set(survey) == {
        "ticket_number",
        "subject",
        "customer_name",
        "organization_name",
        "solved_at",
        "can_rate",
        "score",
        "comment",
        "rated_at",
    }


def test_customer_rates_and_the_rating_shows_for_the_team(client):
    number = solved_ticket(client, rated=False)
    token = client.get(f"/api/tickets/{number}/satisfaction").json()["link"].rsplit("/", 1)[1]

    response = client.put(f"/api/satisfaction/{token}", json={"score": 4, "comment": "  Quick and clear.  "})
    assert response.status_code == 200
    assert response.json()["score"] == 4
    assert response.json()["comment"] == "Quick and clear."

    info = client.get(f"/api/tickets/{number}/satisfaction").json()
    assert (info["score"], info["comment"]) == (4, "Quick and clear.")
    assert info["rated_at"]
    latest = client.get("/api/satisfaction/ratings").json()[0]
    assert latest == {"ticket_number": number, "score": 4, "comment": "Quick and clear.", "rated_at": info["rated_at"]}

    # The customer can change their mind, and a blank comment is kept as none.
    client.put(f"/api/satisfaction/{token}", json={"score": 5, "comment": "   "})
    info = client.get(f"/api/tickets/{number}/satisfaction").json()
    assert (info["score"], info["comment"]) == (5, None)


def test_rating_must_be_one_to_five(client):
    number = solved_ticket(client, rated=False)
    token = client.get(f"/api/tickets/{number}/satisfaction").json()["link"].rsplit("/", 1)[1]
    for score in (0, 6):
        assert client.put(f"/api/satisfaction/{token}", json={"score": score}).status_code == 422
    assert client.put(f"/api/satisfaction/{token}", json={}).status_code == 422


def test_unknown_link_and_ticket(client):
    assert client.get("/api/satisfaction/not-a-real-link").status_code == 404
    assert client.put("/api/satisfaction/not-a-real-link", json={"score": 5}).status_code == 404
    assert client.get("/api/tickets/99999/satisfaction").status_code == 404


def test_unsolved_ticket_has_no_link(client):
    number = open_ticket(client)
    info = client.get(f"/api/tickets/{number}/satisfaction").json()
    assert info == {"ticket_number": number, "link": None, "score": None, "comment": None, "rated_at": None}


def test_reopened_ticket_keeps_its_rating_but_cant_be_rated_until_solved_again(client, engine):
    number = solved_ticket(client, rated=True)
    before = client.get(f"/api/tickets/{number}/satisfaction").json()
    token = before["link"].rsplit("/", 1)[1]
    with engine.begin() as conn:
        conn.execute(update(tickets).where(tickets.c.id == number).values(status="Open", solved_at=None))

    info = client.get(f"/api/tickets/{number}/satisfaction").json()
    assert info["link"] is None
    assert info["score"] == before["score"]
    assert client.get(f"/api/satisfaction/{token}").json()["can_rate"] is False
    assert client.put(f"/api/satisfaction/{token}", json={"score": 1}).status_code == 409


def test_newly_solved_ticket_gets_a_link(client, engine):
    number = open_ticket(client)
    with engine.begin() as conn:
        conn.execute(update(tickets).where(tickets.c.id == number).values(status="Solved"))
    link = client.get(f"/api/tickets/{number}/satisfaction").json()["link"]
    token = link.rsplit("/", 1)[1]
    assert len(token) == 32
    assert client.put(f"/api/satisfaction/{token}", json={"score": 3}).json()["score"] == 3
