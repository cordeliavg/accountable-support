"""One ticket's timeline, and replying, adding notes, recording the customer's answer and changing the ticket."""

from datetime import datetime
from typing import Annotated, Literal

from fastapi import APIRouter, Depends, HTTPException, status
from pydantic import BaseModel, Field, field_validator
from sqlalchemy import Connection, insert, select, update

from app.db import utcnow
from app.deps import get_conn
from app.models.core import agents, contacts, ticket_events, tickets
from app.routers.tickets import Priority, Status, TicketSummary, get_ticket_summary

router = APIRouter(tags=["ticket detail"])

Conn = Annotated[Connection, Depends(get_conn)]
EventKind = Literal[
    "customer_message",
    "reply",
    "note",
    "status_change",
    "priority_change",
    "assignee_change",
]
UNASSIGNED = "Unassigned"


class Author(BaseModel):
    id: int
    name: str
    type: Literal["agent", "contact"]


class TimelineEvent(BaseModel):
    id: int
    kind: EventKind
    created_at: datetime
    # Who wrote it or made the change. None for a change made while the ticket had no assignee.
    author: Author | None
    body: str | None
    old_value: str | None
    new_value: str | None


class Message(BaseModel):
    body: str = Field(min_length=1, max_length=20000)

    @field_validator("body", mode="before")
    @classmethod
    def strip(cls, value: object) -> object:
        return value.strip() if isinstance(value, str) else value


class TeamMessage(Message):
    # Only for an unassigned ticket: who writes it. The ticket is then assigned to them.
    agent_id: int | None = None


class Reply(TeamMessage):
    # Set the ticket's status at the same time, such as Waiting on customer.
    status: Status | None = None


class CustomerAnswer(Message):
    status: Status | None = None


class TicketChange(BaseModel):
    status: Status | None = None
    priority: Priority | None = None
    # Leave out to keep the assignee; null to unassign.
    assignee_id: int | None = None


@router.get("/tickets/{number}/timeline")
def get_timeline(number: int, conn: Conn) -> list[TimelineEvent]:
    get_ticket_summary(conn, number)  # 404 for an unknown ticket
    query = (
        select(
            ticket_events,
            agents.c.name.label("agent_name"),
            contacts.c.name.label("contact_name"),
        )
        .outerjoin(agents, ticket_events.c.agent_id == agents.c.id)
        .outerjoin(contacts, ticket_events.c.contact_id == contacts.c.id)
        .where(ticket_events.c.ticket_id == number)
        .order_by(ticket_events.c.created_at, ticket_events.c.id)
    )
    events = []
    for row in conn.execute(query):
        author = None
        if row.contact_id is not None:
            author = Author(id=row.contact_id, name=row.contact_name, type="contact")
        elif row.agent_id is not None:
            author = Author(id=row.agent_id, name=row.agent_name, type="agent")
        events.append(
            TimelineEvent(
                id=row.id,
                kind=row.kind,
                created_at=row.created_at,
                author=author,
                body=row.body,
                old_value=row.old_value,
                new_value=row.new_value,
            )
        )
    return events


class _Ticket:
    """The ticket being changed, and the events added to it in this request."""

    def __init__(self, conn: Connection, number: int):
        row = conn.execute(select(tickets).where(tickets.c.id == number)).first()
        if row is None:
            raise HTTPException(status.HTTP_404_NOT_FOUND, f"Ticket {number} not found")
        self.conn = conn
        self.number = number
        self.status: str = row.status
        self.priority: str = row.priority
        self.assignee_id: int | None = row.assignee_id
        self.contact_id: int = row.contact_id
        self.first_answered_at: datetime | None = row.first_answered_at
        self.now = utcnow()
        self.changes: dict[str, object] = {}
        self.touched = False

    def add(self, kind: str, **values: object) -> None:
        self.touched = True
        self.conn.execute(
            insert(ticket_events).values(
                ticket_id=self.number, kind=kind, created_at=self.now, **values
            )
        )

    def agent_name(self, agent_id: int | None) -> str:
        if agent_id is None:
            return UNASSIGNED
        name = self.conn.execute(
            select(agents.c.name).where(agents.c.id == agent_id)
        ).scalar()
        if name is None:
            raise HTTPException(
                status.HTTP_422_UNPROCESSABLE_CONTENT, "Choose someone from the team"
            )
        return name

    def set_assignee(self, agent_id: int | None) -> None:
        if agent_id == self.assignee_id:
            return
        old, new = self.agent_name(self.assignee_id), self.agent_name(agent_id)
        # The new assignee makes the change; when unassigning, the person who had it.
        self.add(
            "assignee_change",
            agent_id=agent_id or self.assignee_id,
            old_value=old,
            new_value=new,
        )
        self.assignee_id = agent_id
        self.changes["assignee_id"] = agent_id

    def set_priority(self, priority: str) -> None:
        if priority == self.priority:
            return
        self.add(
            "priority_change",
            agent_id=self.assignee_id,
            old_value=self.priority,
            new_value=priority,
        )
        self.priority = priority
        self.changes["priority"] = priority

    def set_status(self, new: str) -> None:
        if new == self.status:
            return
        self.add(
            "status_change",
            agent_id=self.assignee_id,
            old_value=self.status,
            new_value=new,
        )
        self.status = new
        self.changes["status"] = new
        # solved_at is when the ticket became Solved; reopening clears it.
        self.changes["solved_at"] = self.now if new == "Solved" else None

    def writer(self, agent_id: int | None) -> int:
        """The team member writing a reply or note: the assignee, or whoever is chosen for an unassigned ticket."""
        if self.assignee_id is not None:
            if agent_id is not None and agent_id != self.assignee_id:
                raise HTTPException(
                    status.HTTP_422_UNPROCESSABLE_CONTENT,
                    "Replies and notes are written as the ticket's assignee",
                )
            return self.assignee_id
        if agent_id is None:
            raise HTTPException(
                status.HTTP_422_UNPROCESSABLE_CONTENT,
                "Choose who is writing, as the ticket has no assignee",
            )
        self.set_assignee(agent_id)
        return agent_id

    def save(self) -> TicketSummary:
        if self.touched:
            self.conn.execute(
                update(tickets)
                .where(tickets.c.id == self.number)
                .values(updated_at=self.now, **self.changes)
            )
        return get_ticket_summary(self.conn, self.number)


@router.post("/tickets/{number}/replies", status_code=status.HTTP_201_CREATED)
def add_reply(number: int, body: Reply, conn: Conn) -> TicketSummary:
    ticket = _Ticket(conn, number)
    agent_id = ticket.writer(body.agent_id)
    ticket.add("reply", agent_id=agent_id, body=body.body)
    if ticket.first_answered_at is None:
        ticket.changes["first_answered_at"] = ticket.now
    if body.status:
        ticket.set_status(body.status)
    return ticket.save()


@router.post("/tickets/{number}/notes", status_code=status.HTTP_201_CREATED)
def add_note(number: int, body: TeamMessage, conn: Conn) -> TicketSummary:
    ticket = _Ticket(conn, number)
    agent_id = ticket.writer(body.agent_id)
    ticket.add("note", agent_id=agent_id, body=body.body)
    return ticket.save()


@router.post("/tickets/{number}/customer-messages", status_code=status.HTTP_201_CREATED)
def add_customer_answer(number: int, body: CustomerAnswer, conn: Conn) -> TicketSummary:
    ticket = _Ticket(conn, number)
    ticket.add("customer_message", contact_id=ticket.contact_id, body=body.body)
    if body.status:
        ticket.set_status(body.status)
    return ticket.save()


@router.patch("/tickets/{number}")
def change_ticket(number: int, body: TicketChange, conn: Conn) -> TicketSummary:
    ticket = _Ticket(conn, number)
    # Assignee first, so the new assignee is the one who changes the status or priority.
    if "assignee_id" in body.model_fields_set:
        ticket.set_assignee(body.assignee_id)
    if body.priority:
        ticket.set_priority(body.priority)
    if body.status:
        ticket.set_status(body.status)
    return ticket.save()
