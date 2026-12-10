"""The knowledge base: help articles, and the articles linked to each ticket."""

from sqlalchemy import CheckConstraint, Column, ForeignKey, Index, Integer, String, Table, Text

from app.db import UTCDateTime, metadata

ARTICLE_CATEGORIES = (
    "Bookings",
    "Online ordering",
    "Portals and sign-in",
    "Network and Wi-Fi",
    "Email",
    "Websites",
    "Support plans and backups",
)

articles = Table(
    "articles",
    metadata,
    Column("id", Integer, primary_key=True),
    Column("title", String, nullable=False),
    Column("category", String, nullable=False),
    Column("body", Text, nullable=False),
    Column("created_at", UTCDateTime, nullable=False),
    Column("updated_at", UTCDateTime, nullable=False),
    CheckConstraint(f"category IN {ARTICLE_CATEGORIES!r}", name="ck_articles_category"),
)

# An article linked to a ticket. A ticket can link several articles, and an article many tickets.
ticket_articles = Table(
    "ticket_articles",
    metadata,
    Column("ticket_id", Integer, ForeignKey("tickets.id", ondelete="CASCADE"), primary_key=True),
    Column("article_id", Integer, ForeignKey("articles.id", ondelete="CASCADE"), primary_key=True),
    Column("linked_at", UTCDateTime, nullable=False),
)

Index("ix_ticket_articles_article", ticket_articles.c.article_id)
