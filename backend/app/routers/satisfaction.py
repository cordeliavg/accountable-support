"""Customer satisfaction ratings.

The team side gives a solved ticket's link and every rating. The customer side, under
/satisfaction/{token}, shows the customer only their ticket's subject and takes the rating.
"""

import secrets
from datetime import datetime
from typing import Annotated

from fastapi import APIRouter, Depends, HTTPException, status
from pydantic import BaseModel, Field, field_validator
from sqlalchemy import Connection, insert, select, update

from app.db import utcnow
from app.deps import get_conn
from app.models.core import contacts, organizations, tickets
from app.models.satisfaction import satisfaction_surveys

router = APIRouter(tags=["satisfaction"])

Conn = Annotated[Connection, Depends(get_conn)]


def new_token() -> str:
    return secrets.token_hex(16)


def link_for(token: str) -> str:
    return f"/satisfaction/{token}"


class Rating(BaseModel):
    ticket_number: int
    score: int
    comment: str | None
    rated_at: datetime


class TicketSatisfaction(BaseModel):
    """What the team sees on a ticket."""

    ticket_number: int
    # The customer's link, while the ticket is solved.
    link: str | None
    score: int | None
    comment: str | None
    rated_at: datetime | None


class Survey(BaseModel):
    """What the customer sees: their ticket and any rating they already gave."""

    ticket_number: int
    subject: str
    customer_name: str
    organization_name: str
    solved_at: datetime | None
    can_rate: bool
    score: int | None
    comment: str | None
    rated_at: datetime | None


class RatingIn(BaseModel):
    score: int = Field(ge=1, le=5)
    comment: str | None = Field(default=None, max_length=5000)

    @field_validator("comment", mode="before")
    @classmethod
    def blank_is_none(cls, value: object) -> object:
        if isinstance(value, str):
            value = value.strip()
            return value or None
        return value


@router.get("/satisfaction/ratings")
def list_ratings(conn: Conn) -> list[Rating]:
    """Every rating, newest first, for the ticket list and the dashboard."""
    rows = conn.execute(
        select(satisfaction_surveys)
        .where(satisfaction_surveys.c.rating.is_not(None))
        .order_by(satisfaction_surveys.c.rated_at.desc(), satisfaction_surveys.c.ticket_id.desc())
    )
    return [Rating(ticket_number=r.ticket_id, score=r.rating, comment=r.comment, rated_at=r.rated_at) for r in rows]


def ensure_survey(conn: Connection, number: int) -> str:
    """The ticket's survey token, made the first time it's asked for."""
    token = conn.execute(
        select(satisfaction_surveys.c.token).where(satisfaction_surveys.c.ticket_id == number)
    ).scalar()
    if token is None:
        token = new_token()
        conn.execute(insert(satisfaction_surveys).values(ticket_id=number, token=token, created_at=utcnow()))
    return token


@router.get("/tickets/{number}/satisfaction")
def get_ticket_satisfaction(number: int, conn: Conn) -> TicketSatisfaction:
    ticket_status = conn.execute(select(tickets.c.status).where(tickets.c.id == number)).scalar()
    if ticket_status is None:
        raise HTTPException(status.HTTP_404_NOT_FOUND, f"Ticket {number} not found")
    link = link_for(ensure_survey(conn, number)) if ticket_status == "Solved" else None
    # A ticket that was opened again keeps the rating it had.
    row = conn.execute(select(satisfaction_surveys).where(satisfaction_surveys.c.ticket_id == number)).first()
    return TicketSatisfaction(
        ticket_number=number,
        link=link,
        score=row.rating if row else None,
        comment=row.comment if row else None,
        rated_at=row.rated_at if row else None,
    )


def load_survey(conn: Connection, token: str) -> Survey:
    row = conn.execute(
        select(
            satisfaction_surveys,
            tickets.c.subject,
            tickets.c.status,
            tickets.c.solved_at,
            contacts.c.name.label("customer_name"),
            organizations.c.name.label("organization_name"),
        )
        .join(tickets, satisfaction_surveys.c.ticket_id == tickets.c.id)
        .join(contacts, tickets.c.contact_id == contacts.c.id)
        .join(organizations, contacts.c.organization_id == organizations.c.id)
        .where(satisfaction_surveys.c.token == token)
    ).first()
    if row is None:
        raise HTTPException(status.HTTP_404_NOT_FOUND, "This link doesn't match a ticket")
    return Survey(
        ticket_number=row.ticket_id,
        subject=row.subject,
        customer_name=row.customer_name,
        organization_name=row.organization_name,
        solved_at=row.solved_at,
        can_rate=row.status == "Solved",
        score=row.rating,
        comment=row.comment,
        rated_at=row.rated_at,
    )


@router.get("/satisfaction/{token}")
def get_survey(token: str, conn: Conn) -> Survey:
    return load_survey(conn, token)


@router.put("/satisfaction/{token}")
def rate(token: str, body: RatingIn, conn: Conn) -> Survey:
    survey = load_survey(conn, token)
    if not survey.can_rate:
        raise HTTPException(
            status.HTTP_409_CONFLICT, "This ticket is being worked on again, so it can't be rated just now"
        )
    conn.execute(
        update(satisfaction_surveys)
        .where(satisfaction_surveys.c.token == token)
        .values(rating=body.score, comment=body.comment, rated_at=utcnow())
    )
    return load_survey(conn, token)
