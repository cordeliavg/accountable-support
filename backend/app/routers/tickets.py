"""The ticket list, one ticket's summary, and adding a ticket."""

from datetime import datetime
from typing import Annotated, Literal

from fastapi import APIRouter, Depends, HTTPException, Query, status
from pydantic import BaseModel, Field, field_validator
from sqlalchemy import ColumnElement, Connection, Select, case, func, insert, or_, select

from app.db import insert_id, utcnow
from app.deps import get_conn
from app.models.core import PRIORITIES, STATUSES, agents, contacts, organizations, ticket_events, tickets
from app.sla import TicketSla, ticket_sla

router = APIRouter(tags=["tickets"])

Conn = Annotated[Connection, Depends(get_conn)]
Priority = Literal["Low", "Normal", "High", "Urgent"]
Status = Literal["New", "Open", "Waiting on customer", "Solved"]
SortKey = Literal[
    "number", "subject", "customer", "organization", "priority", "status", "assignee", "created_at", "updated_at"
]


class PersonRef(BaseModel):
    id: int
    name: str


class ContactRef(PersonRef):
    email: str


class TicketSummary(BaseModel):
    number: int
    subject: str
    priority: Priority
    status: Status
    created_at: datetime
    updated_at: datetime
    first_answered_at: datetime | None
    solved_at: datetime | None
    contact: ContactRef
    organization: PersonRef
    assignee: PersonRef | None
    sla: TicketSla


class TicketCreate(BaseModel):
    subject: str = Field(min_length=1, max_length=200)
    contact_id: int
    priority: Priority = "Normal"
    assignee_id: int | None = None
    message: str = Field(min_length=1, max_length=20000)

    @field_validator("subject", "message", mode="before")
    @classmethod
    def strip(cls, value: object) -> object:
        return value.strip() if isinstance(value, str) else value


def priority_rank():
    return case({p: i for i, p in enumerate(PRIORITIES)}, value=tickets.c.priority)


def status_rank():
    return case({s: i for i, s in enumerate(STATUSES)}, value=tickets.c.status)


def ticket_summary_query() -> Select:
    """Tickets joined with their customer, organization and assignee. Other features can build on it."""
    return (
        select(
            tickets,
            contacts.c.name.label("contact_name"),
            contacts.c.email.label("contact_email"),
            organizations.c.id.label("organization_id"),
            organizations.c.name.label("organization_name"),
            agents.c.name.label("assignee_name"),
        )
        .join(contacts, tickets.c.contact_id == contacts.c.id)
        .join(organizations, contacts.c.organization_id == organizations.c.id)
        .outerjoin(agents, tickets.c.assignee_id == agents.c.id)
    )


def to_summary(row) -> TicketSummary:
    return TicketSummary(
        number=row.id,
        subject=row.subject,
        priority=row.priority,
        status=row.status,
        created_at=row.created_at,
        updated_at=row.updated_at,
        first_answered_at=row.first_answered_at,
        solved_at=row.solved_at,
        contact=ContactRef(id=row.contact_id, name=row.contact_name, email=row.contact_email),
        organization=PersonRef(id=row.organization_id, name=row.organization_name),
        assignee=PersonRef(id=row.assignee_id, name=row.assignee_name) if row.assignee_id else None,
        sla=ticket_sla(row.priority, row.created_at, row.first_answered_at, row.solved_at),
    )


SORT_COLUMNS = {
    "number": lambda: tickets.c.id,
    "subject": lambda: func.lower(tickets.c.subject),
    "customer": lambda: func.lower(contacts.c.name),
    "organization": lambda: func.lower(organizations.c.name),
    "priority": priority_rank,
    "status": status_rank,
    # Unassigned tickets sort after everyone, whichever way.
    "assignee": lambda: func.lower(func.coalesce(agents.c.name, "~")),
    "created_at": lambda: tickets.c.created_at,
    "updated_at": lambda: tickets.c.updated_at,
}


@router.get("/tickets")
def list_tickets(
    conn: Conn,
    q: Annotated[str | None, Query(description="Search subjects, customers and organizations")] = None,
    status_: Annotated[list[Status] | None, Query(alias="status")] = None,
    priority: Annotated[list[Priority] | None, Query()] = None,
    organization_id: Annotated[list[int] | None, Query()] = None,
    assignee: Annotated[
        list[str] | None, Query(description="Agent ids, or 'unassigned' for tickets with no assignee")
    ] = None,
    breached: Annotated[bool, Query(description="Only tickets past a first reply or solve target")] = False,
    sort: SortKey = "created_at",
    order: Literal["asc", "desc"] = "desc",
) -> list[TicketSummary]:
    query = ticket_summary_query()

    if q and q.strip():
        term = q.strip()
        like = f"%{term}%"
        matches: list[ColumnElement[bool]] = [
            tickets.c.subject.ilike(like),
            contacts.c.name.ilike(like),
            organizations.c.name.ilike(like),
        ]
        number = term.lstrip("#")
        if number.isdigit():
            matches.append(tickets.c.id == int(number))
        query = query.where(or_(*matches))
    if status_:
        query = query.where(tickets.c.status.in_(status_))
    if priority:
        query = query.where(tickets.c.priority.in_(priority))
    if organization_id:
        query = query.where(organizations.c.id.in_(organization_id))
    if assignee:
        ids = [int(a) for a in assignee if a.isdigit()]
        bad = [a for a in assignee if not a.isdigit() and a != "unassigned"]
        if bad:
            raise HTTPException(status.HTTP_422_UNPROCESSABLE_CONTENT, f"Unknown assignee: {bad[0]}")
        conditions: list[ColumnElement[bool]] = [tickets.c.assignee_id.in_(ids)] if ids else []
        if "unassigned" in assignee:
            conditions.append(tickets.c.assignee_id.is_(None))
        query = query.where(or_(*conditions))

    column = SORT_COLUMNS[sort]()
    direction = column.asc() if order == "asc" else column.desc()
    tiebreak = tickets.c.id.asc() if order == "asc" else tickets.c.id.desc()
    query = query.order_by(direction, tiebreak)
    rows = [to_summary(row) for row in conn.execute(query)]
    if breached:
        rows = [r for r in rows if r.sla.breached]
    return rows


def get_ticket_summary(conn: Connection, number: int) -> TicketSummary:
    row = conn.execute(ticket_summary_query().where(tickets.c.id == number)).first()
    if row is None:
        raise HTTPException(status.HTTP_404_NOT_FOUND, f"Ticket {number} not found")
    return to_summary(row)


@router.get("/tickets/{number}")
def get_ticket(number: int, conn: Conn) -> TicketSummary:
    return get_ticket_summary(conn, number)


@router.post("/tickets", status_code=status.HTTP_201_CREATED)
def create_ticket(body: TicketCreate, conn: Conn) -> TicketSummary:
    if conn.execute(select(contacts.c.id).where(contacts.c.id == body.contact_id)).first() is None:
        raise HTTPException(status.HTTP_422_UNPROCESSABLE_CONTENT, "Choose a customer from the list")
    assignee_name = None
    if body.assignee_id is not None:
        assignee_name = conn.execute(select(agents.c.name).where(agents.c.id == body.assignee_id)).scalar()
        if assignee_name is None:
            raise HTTPException(status.HTTP_422_UNPROCESSABLE_CONTENT, "Choose an assignee from the team")

    now = utcnow()
    number = insert_id(
        conn,
        insert(tickets).values(
            subject=body.subject,
            contact_id=body.contact_id,
            priority=body.priority,
            status="New",
            assignee_id=body.assignee_id,
            created_at=now,
            updated_at=now,
        ),
    )
    conn.execute(
        insert(ticket_events).values(
            ticket_id=number, kind="customer_message", contact_id=body.contact_id, body=body.message, created_at=now
        )
    )
    if body.assignee_id is not None:
        conn.execute(
            insert(ticket_events).values(
                ticket_id=number,
                kind="assignee_change",
                agent_id=body.assignee_id,
                old_value="Unassigned",
                new_value=assignee_name,
                created_at=now,
            )
        )
    return get_ticket_summary(conn, number)
