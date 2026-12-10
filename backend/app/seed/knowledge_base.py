"""Sample knowledge base articles, linked to some of the tickets they help with."""

from datetime import timedelta

from sqlalchemy import Connection, insert, select

from app.db import insert_id
from app.models.core import tickets
from app.models.knowledge_base import ARTICLE_CATEGORIES, articles, ticket_articles
from app.seed import SeedContext
from app.seed.knowledge_base_content import ARTICLES

ORDER = 40
# Share of matching tickets that have the article linked.
LINK_SHARE = 0.4
# Articles were written over the months before the sample tickets.
WRITTEN_DAYS_AGO = (100, 200)


def seed(conn: Connection, ctx: SeedContext) -> None:
    rng, now = ctx.rng, ctx.now

    ticket_rows = conn.execute(
        select(tickets.c.id, tickets.c.subject, tickets.c.created_at, tickets.c.first_answered_at).order_by(
            tickets.c.id
        )
    ).all()

    article_ids = []
    links = []
    for title, category, body, subjects in ARTICLES:
        assert category in ARTICLE_CATEGORIES, category
        created_at = now - timedelta(days=rng.uniform(*WRITTEN_DAYS_AGO))
        # A few articles were edited since.
        updated_at = created_at
        if rng.random() < 0.4:
            updated_at = now - timedelta(days=rng.uniform(2, 60))
        article_id = insert_id(
            conn,
            insert(articles).values(
                title=title, category=category, body=body, created_at=created_at, updated_at=updated_at
            ),
        )
        article_ids.append(article_id)

        matching = [t for t in ticket_rows if t.subject in subjects]
        chosen = [t for t in matching if rng.random() < LINK_SHARE]
        # Every article helped with at least one ticket.
        if not chosen and matching:
            chosen = [rng.choice(matching)]
        for ticket in chosen:
            # Linked while the team worked on the ticket, usually around the first reply.
            linked_at = ticket.first_answered_at or ticket.created_at + timedelta(minutes=rng.uniform(5, 30))
            links.append({"ticket_id": ticket.id, "article_id": article_id, "linked_at": min(linked_at, now)})

    if links:
        conn.execute(insert(ticket_articles), links)
    ctx.data.update(article_ids=article_ids)
