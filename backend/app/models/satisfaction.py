"""Customer satisfaction: one survey per solved ticket, opened by the customer from a private link."""

from sqlalchemy import CheckConstraint, Column, ForeignKey, Integer, String, Table, Text

from app.db import UTCDateTime, metadata

SCORES = (1, 2, 3, 4, 5)

satisfaction_surveys = Table(
    "satisfaction_surveys",
    metadata,
    Column("ticket_id", Integer, ForeignKey("tickets.id", ondelete="CASCADE"), primary_key=True),
    # The hard-to-guess part of the customer's link, so one customer can't rate another's ticket.
    Column("token", String, nullable=False, unique=True),
    Column("created_at", UTCDateTime, nullable=False),
    # Empty until the customer rates the answer. They can change it while the ticket is solved.
    Column("score", Integer, nullable=True),
    Column("comment", Text, nullable=True),
    Column("rated_at", UTCDateTime, nullable=True),
    CheckConstraint("score IS NULL OR score BETWEEN 1 AND 5", name="ck_satisfaction_score"),
)
