from datetime import UTC, datetime, timedelta

from sqlalchemy import select

from app.models.core import tickets
from app.models.knowledge_base import ARTICLE_CATEGORIES, ticket_articles
from tests.conftest import NOW


def article_by_title(client, title):
    return next(a for a in client.get("/api/articles").json() if a["title"] == title)


def test_sample_articles_are_seeded_and_linked(client, engine):
    rows = client.get("/api/articles").json()
    assert 15 <= len(rows) <= 20
    assert {r["category"] for r in rows} == set(ARTICLE_CATEGORIES)
    assert sum(r["linked_tickets"] for r in rows) >= 30
    titles = [r["title"].lower() for r in rows]
    assert titles == sorted(titles)

    with engine.connect() as conn:
        links = conn.execute(
            select(ticket_articles.c.linked_at, tickets.c.created_at).join(
                tickets, tickets.c.id == ticket_articles.c.ticket_id
            )
        ).all()
    assert all(created <= linked <= NOW for linked, created in links)


def test_list_gives_a_short_excerpt(client):
    rows = client.get("/api/articles").json()
    assert all(0 < len(r["excerpt"]) <= 181 and "\n" not in r["excerpt"] for r in rows)


def test_categories(client):
    assert client.get("/api/articles/categories").json() == list(ARTICLE_CATEGORIES)


def test_search_matches_title_body_and_category(client):
    by_title = client.get("/api/articles", params={"q": "spam"}).json()
    assert by_title[0]["title"] == "Emails going to spam"

    by_body = client.get("/api/articles", params={"q": "DKIM"}).json()
    assert by_body and all("DKIM" not in r["title"] for r in by_body)

    by_category = client.get("/api/articles", params={"q": "network"}).json()
    assert {"Wi-Fi drops and office internet outages"} <= {r["title"] for r in by_category}

    assert client.get("/api/articles", params={"q": "zzz-nothing"}).json() == []


def test_search_needs_every_word(client):
    rows = client.get("/api/articles", params={"q": "fixed address printer"}).json()
    assert [r["title"] for r in rows] == ["Wi-Fi drops and office internet outages"]


def test_filter_by_category(client):
    rows = client.get("/api/articles", params=[("category", "Email"), ("category", "Websites")]).json()
    assert rows and {r["category"] for r in rows} == {"Email", "Websites"}


def test_article_shows_its_linked_tickets(client):
    summary = article_by_title(client, "Wi-Fi drops and office internet outages")
    article = client.get(f"/api/articles/{summary['id']}").json()
    assert article["body"].startswith("Start by finding out")
    assert len(article["tickets"]) == summary["linked_tickets"] > 0
    assert {"number", "subject", "status", "organization"} <= set(article["tickets"][0])
    created = [t["created_at"] for t in article["tickets"]]
    assert created == sorted(created, reverse=True)


def test_missing_article(client):
    assert client.get("/api/articles/9999").status_code == 404


def test_write_an_article(client):
    before = len(client.get("/api/articles").json())
    response = client.post(
        "/api/articles",
        json={"title": "  Resetting the till  ", "category": "Online ordering", "body": "Hold the power button."},
    )
    assert response.status_code == 201
    article = response.json()
    assert article["title"] == "Resetting the till"
    assert abs(datetime.fromisoformat(article["created_at"]) - datetime.now(UTC)) < timedelta(minutes=1)

    rows = client.get("/api/articles").json()
    assert len(rows) == before + 1
    saved = client.get(f"/api/articles/{article['id']}").json()
    assert saved["body"] == "Hold the power button." and saved["tickets"] == []


def test_article_needs_title_body_and_known_category(client):
    good = {"title": "T", "category": "Email", "body": "B"}
    assert client.post("/api/articles", json={**good, "title": "   "}).status_code == 422
    assert client.post("/api/articles", json={**good, "body": ""}).status_code == 422
    assert client.post("/api/articles", json={**good, "category": "Gardening"}).status_code == 422


def test_edit_an_article(client):
    summary = article_by_title(client, "Emails going to spam")
    original = client.get(f"/api/articles/{summary['id']}").json()
    response = client.put(
        f"/api/articles/{summary['id']}",
        json={"title": "Emails landing in spam", "category": "Email", "body": "Check SPF first."},
    )
    assert response.status_code == 200
    saved = client.get(f"/api/articles/{summary['id']}").json()
    assert saved["title"] == "Emails landing in spam"
    assert saved["body"] == "Check SPF first."
    assert saved["created_at"] == original["created_at"]
    assert saved["updated_at"] > original["updated_at"]
    assert len(saved["tickets"]) == len(original["tickets"])

    assert client.put("/api/articles/9999", json={"title": "T", "category": "Email", "body": "B"}).status_code == 404


def test_saving_without_changes_keeps_the_updated_time(client):
    summary = article_by_title(client, "Emails going to spam")
    original = client.get(f"/api/articles/{summary['id']}").json()
    body = {k: original[k] for k in ("title", "category", "body")}
    assert client.put(f"/api/articles/{summary['id']}", json=body).json()["updated_at"] == original["updated_at"]


def test_link_and_unlink_an_article_on_a_ticket(client):
    article = article_by_title(client, "Support plan renewals, users and invoices")
    number = client.get("/api/tickets", params={"q": "Wi-Fi"}).json()[0]["number"]
    before = client.get(f"/api/tickets/{number}/articles").json()

    response = client.post(f"/api/tickets/{number}/articles", json={"article_id": article["id"]})
    assert response.status_code == 201
    linked = response.json()
    assert linked[-1]["id"] == article["id"] and linked[-1]["title"] == article["title"]
    assert len(linked) == len(before) + 1

    # Linking twice keeps one link.
    again = client.post(f"/api/tickets/{number}/articles", json={"article_id": article["id"]}).json()
    assert len(again) == len(linked)

    detail = client.get(f"/api/articles/{article['id']}").json()
    assert number in [t["number"] for t in detail["tickets"]]

    assert client.delete(f"/api/tickets/{number}/articles/{article['id']}").status_code == 204
    assert client.get(f"/api/tickets/{number}/articles").json() == before
    detail = client.get(f"/api/articles/{article['id']}").json()
    assert number not in [t["number"] for t in detail["tickets"]]


def test_linking_needs_a_real_ticket_and_article(client):
    article = client.get("/api/articles").json()[0]
    assert client.post("/api/tickets/1/articles", json={"article_id": article["id"]}).status_code == 404
    assert client.post("/api/tickets/1001/articles", json={"article_id": 9999}).status_code == 404
    assert client.get("/api/tickets/1/articles").status_code == 404
