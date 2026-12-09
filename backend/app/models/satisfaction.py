"""Customer satisfaction: one survey per solved ticket, opened by the customer from a private link."""

from sqlalchemy import CheckConstraint, Column, ForeignKey, Integer, String, Table, Text

from app.db import UTCDateTime, metadata

satisfaction_surveys = Table(
    "satisfaction_surveys",
    metadata,
    Column("ticket_id", Integer, ForeignKey("tickets.id", ondelete="CASCADE"), primary_key=True),
    # The hard-to-guess part of the customer's link, so one customer can't rate another's ticket.
    Column("token", String, nullable=False, unique=True),
    Column("created_at", UTCDateTime, nullable=False),
    # Empty until the customer rates the answer. They can change it while the ticket is solved.
    Column("rating", Integer, nullable=True),
    Column("comment", Text, nullable=True),
    Column("rated_at", UTCDateTime, nullable=True),
    CheckConstraint("rating IS NULL OR rating BETWEEN 1 AND 5", name="ck_satisfaction_rating"),
)
