"""The knowledge base: list, search, read, write and edit articles, and link them to tickets."""

from datetime import datetime
from typing import Annotated

from fastapi import APIRouter, Depends, HTTPException, Query, Response, status
from pydantic import BaseModel, Field, field_validator
from sqlalchemy import ColumnElement, Connection, and_, case, delete, func, insert, or_, select, update

from app.db import insert_id, utcnow
from app.deps import get_conn
from app.models.core import tickets
from app.models.knowledge_base import ARTICLE_CATEGORIES, articles, ticket_articles
from app.routers.tickets import TicketSummary, ticket_summary_query, to_summary

router = APIRouter(tags=["knowledge base"])

Conn = Annotated[Connection, Depends(get_conn)]

EXCERPT_LENGTH = 180


class ArticleSummary(BaseModel):
    id: int
    title: str
    category: str
    excerpt: str
    created_at: datetime
    updated_at: datetime
    linked_tickets: int


class Article(BaseModel):
    id: int
    title: str
    category: str
    body: str
    created_at: datetime
    updated_at: datetime


class ArticleDetail(Article):
    tickets: list[TicketSummary]


class LinkedArticle(BaseModel):
    id: int
    title: str
    category: str
    linked_at: datetime


class ArticleWrite(BaseModel):
    title: str = Field(min_length=1, max_length=200)
    category: str
    body: str = Field(min_length=1, max_length=50000)

    @field_validator("title", "body", mode="before")
    @classmethod
    def strip(cls, value: object) -> object:
        return value.strip() if isinstance(value, str) else value

    @field_validator("category")
    @classmethod
    def known_category(cls, value: str) -> str:
        if value not in ARTICLE_CATEGORIES:
            raise ValueError("Choose a category from the list")
        return value


class ArticleLink(BaseModel):
    article_id: int


def excerpt(body: str) -> str:
    text = " ".join(body.split())
    if len(text) <= EXCERPT_LENGTH:
        return text
    cut = text[:EXCERPT_LENGTH].rsplit(" ", 1)[0]
    return f"{cut.rstrip(',.;:')}…"


def link_counts():
    return (
        select(ticket_articles.c.article_id, func.count().label("linked_tickets"))
        .group_by(ticket_articles.c.article_id)
        .subquery()
    )


def get_article_row(conn: Connection, article_id: int):
    row = conn.execute(select(articles).where(articles.c.id == article_id)).mappings().first()
    if row is None:
        raise HTTPException(status.HTTP_404_NOT_FOUND, f"Article {article_id} not found")
    return row


def ensure_ticket(conn: Connection, number: int) -> None:
    if conn.execute(select(tickets.c.id).where(tickets.c.id == number)).first() is None:
        raise HTTPException(status.HTTP_404_NOT_FOUND, f"Ticket {number} not found")


@router.get("/articles/categories")
def list_categories() -> list[str]:
    return list(ARTICLE_CATEGORIES)


@router.get("/articles")
def list_articles(
    conn: Conn,
    q: Annotated[str | None, Query(description="Search titles, bodies and categories")] = None,
    category: Annotated[list[str] | None, Query()] = None,
) -> list[ArticleSummary]:
    counts = link_counts()
    query = select(articles, func.coalesce(counts.c.linked_tickets, 0).label("linked_tickets")).outerjoin(
        counts, counts.c.article_id == articles.c.id
    )

    words = (q or "").split()
    if words:
        # Every word has to appear somewhere; articles with the words in the title come first.
        conditions: list[ColumnElement[bool]] = []
        in_title: list[ColumnElement[bool]] = []
        for word in words:
            like = f"%{word}%"
            conditions.append(
                or_(articles.c.title.ilike(like), articles.c.body.ilike(like), articles.c.category.ilike(like))
            )
            in_title.append(articles.c.title.ilike(like))
        query = query.where(and_(*conditions)).order_by(case((and_(*in_title), 0), else_=1))
    if category:
        query = query.where(articles.c.category.in_(category))

    query = query.order_by(func.lower(articles.c.title), articles.c.id)
    return [
        ArticleSummary(
            id=row.id,
            title=row.title,
            category=row.category,
            excerpt=excerpt(row.body),
            created_at=row.created_at,
            updated_at=row.updated_at,
            linked_tickets=row.linked_tickets,
        )
        for row in conn.execute(query)
    ]


@router.get("/articles/{article_id}")
def get_article(article_id: int, conn: Conn) -> ArticleDetail:
    row = get_article_row(conn, article_id)
    linked = conn.execute(
        ticket_summary_query()
        .join(ticket_articles, ticket_articles.c.ticket_id == tickets.c.id)
        .where(ticket_articles.c.article_id == article_id)
        .order_by(tickets.c.created_at.desc(), tickets.c.id.desc())
    )
    return ArticleDetail(**row, tickets=[to_summary(t) for t in linked])


@router.post("/articles", status_code=status.HTTP_201_CREATED)
def create_article(body: ArticleWrite, conn: Conn) -> Article:
    now = utcnow()
    article_id = insert_id(conn, insert(articles).values(**body.model_dump(), created_at=now, updated_at=now))
    return Article(**get_article_row(conn, article_id))


@router.put("/articles/{article_id}")
def update_article(article_id: int, body: ArticleWrite, conn: Conn) -> Article:
    current = get_article_row(conn, article_id)
    changes = body.model_dump()
    if any(current[key] != value for key, value in changes.items()):
        conn.execute(update(articles).where(articles.c.id == article_id).values(**changes, updated_at=utcnow()))
    return Article(**get_article_row(conn, article_id))


def linked_articles(conn: Connection, number: int) -> list[LinkedArticle]:
    rows = conn.execute(
        select(articles.c.id, articles.c.title, articles.c.category, ticket_articles.c.linked_at)
        .join(ticket_articles, ticket_articles.c.article_id == articles.c.id)
        .where(ticket_articles.c.ticket_id == number)
        .order_by(ticket_articles.c.linked_at, articles.c.id)
    ).mappings()
    return [LinkedArticle(**r) for r in rows]


@router.get("/tickets/{number}/articles")
def list_ticket_articles(number: int, conn: Conn) -> list[LinkedArticle]:
    ensure_ticket(conn, number)
    return linked_articles(conn, number)


@router.post("/tickets/{number}/articles", status_code=status.HTTP_201_CREATED)
def link_article(number: int, body: ArticleLink, conn: Conn) -> list[LinkedArticle]:
    ensure_ticket(conn, number)
    get_article_row(conn, body.article_id)
    exists = conn.execute(
        select(ticket_articles.c.article_id).where(
            ticket_articles.c.ticket_id == number, ticket_articles.c.article_id == body.article_id
        )
    ).first()
    if exists is None:
        conn.execute(insert(ticket_articles).values(ticket_id=number, article_id=body.article_id, linked_at=utcnow()))
    return linked_articles(conn, number)


@router.delete("/tickets/{number}/articles/{article_id}", status_code=status.HTTP_204_NO_CONTENT)
def unlink_article(number: int, article_id: int, conn: Conn) -> Response:
    ensure_ticket(conn, number)
    conn.execute(
        delete(ticket_articles).where(ticket_articles.c.ticket_id == number, ticket_articles.c.article_id == article_id)
    )
    return Response(status_code=status.HTTP_204_NO_CONTENT)
