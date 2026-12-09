"""The tables every feature builds on: the team, the customers, tickets and their timeline."""

from sqlalchemy import CheckConstraint, Column, ForeignKey, Index, Integer, String, Table, Text

from app.db import UTCDateTime, metadata

PRIORITIES = ("Low", "Normal", "High", "Urgent")
STATUSES = ("New", "Open", "Waiting on customer", "Solved")

# Kinds of entry on a ticket's timeline, oldest first.
EVENT_KINDS = (
    "customer_message",  # the customer's first message, or their answer
    "reply",  # the team's reply to the customer
    "note",  # internal note, only the team sees it
    "status_change",
    "priority_change",
    "assignee_change",
)

agents = Table(
    "agents",
    metadata,
    Column("id", Integer, primary_key=True),
    Column("name", String, nullable=False),
    Column("email", String, nullable=False, unique=True),
)

organizations = Table(
    "organizations",
    metadata,
    Column("id", Integer, primary_key=True),
    Column("name", String, nullable=False, unique=True),
    Column("industry", String, nullable=False),
)

contacts = Table(
    "contacts",
    metadata,
    Column("id", Integer, primary_key=True),
    Column("organization_id", Integer, ForeignKey("organizations.id"), nullable=False),
    Column("name", String, nullable=False),
    Column("job_title", String, nullable=False),
    Column("email", String, nullable=False, unique=True),
)

tickets = Table(
    "tickets",
    metadata,
    Column("id", Integer, primary_key=True),
    Column("subject", String, nullable=False),
    Column("contact_id", Integer, ForeignKey("contacts.id"), nullable=False),
    Column("priority", String, nullable=False),
    Column("status", String, nullable=False),
    Column("assignee_id", Integer, ForeignKey("agents.id"), nullable=True),
    Column("created_at", UTCDateTime, nullable=False),
    Column("updated_at", UTCDateTime, nullable=False),
    Column("first_answered_at", UTCDateTime, nullable=True),
    Column("solved_at", UTCDateTime, nullable=True),
    CheckConstraint(f"priority IN {PRIORITIES!r}", name="ck_tickets_priority"),
    CheckConstraint(f"status IN {STATUSES!r}", name="ck_tickets_status"),
)

ticket_events = Table(
    "ticket_events",
    metadata,
    Column("id", Integer, primary_key=True),
    Column("ticket_id", Integer, ForeignKey("tickets.id", ondelete="CASCADE"), nullable=False),
    Column("kind", String, nullable=False),
    # A reply or note is written by an agent; a customer message by a contact.
    Column("agent_id", Integer, ForeignKey("agents.id"), nullable=True),
    Column("contact_id", Integer, ForeignKey("contacts.id"), nullable=True),
    Column("body", Text, nullable=True),
    # For changes: the value before and after, as shown to people.
    Column("old_value", String, nullable=True),
    Column("new_value", String, nullable=True),
    Column("created_at", UTCDateTime, nullable=False),
    CheckConstraint(f"kind IN {EVENT_KINDS!r}", name="ck_ticket_events_kind"),
)

Index("ix_ticket_events_ticket_created", ticket_events.c.ticket_id, ticket_events.c.created_at)
