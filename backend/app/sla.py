"""SLA targets: how long the team has to first reply to a ticket and to solve it, by priority.

The clocks run in calendar hours from when the ticket was created and don't pause, for nights,
weekends or while the ticket waits on the customer. A ticket is held to the targets of its
current priority.
"""

from datetime import datetime, timedelta
from typing import Literal

from pydantic import BaseModel

from app.db import utcnow

# First reply and solve targets, in hours.
TARGET_HOURS: dict[str, tuple[int, int]] = {
    "Urgent": (1, 4),
    "High": (4, 24),
    "Normal": (8, 3 * 24),
    "Low": (24, 7 * 24),
}

# A running clock is "close" to its target once less than this share of the target is left.
CLOSE_SHARE = 0.25

SlaState = Literal["running", "close", "breached", "met"]


class SlaClock(BaseModel):
    """One target on one ticket."""

    target_hours: int
    due_at: datetime
    # When the clock is marked as close to its target, if it's still running then.
    close_at: datetime
    # When the target was reached (first reply, or solved), or None while the clock runs.
    done_at: datetime | None
    state: SlaState


class TicketSla(BaseModel):
    first_reply: SlaClock
    solve: SlaClock
    breached: bool
    close: bool


class SlaTarget(BaseModel):
    priority: str
    first_reply_hours: int
    solve_hours: int


def clock(created_at: datetime, hours: int, done_at: datetime | None, now: datetime) -> SlaClock:
    target = timedelta(hours=hours)
    due_at = created_at + target
    close_at = due_at - target * CLOSE_SHARE
    state: SlaState
    if done_at is not None:
        state = "met" if done_at <= due_at else "breached"
    elif now >= due_at:
        state = "breached"
    elif now >= close_at:
        state = "close"
    else:
        state = "running"
    return SlaClock(target_hours=hours, due_at=due_at, close_at=close_at, done_at=done_at, state=state)


def ticket_sla(
    priority: str,
    created_at: datetime,
    first_answered_at: datetime | None,
    solved_at: datetime | None,
    now: datetime | None = None,
) -> TicketSla:
    now = now or utcnow()
    reply_hours, solve_hours = TARGET_HOURS[priority]
    # A ticket solved without a reply stops its first reply clock too.
    replied = first_answered_at or solved_at
    first_reply = clock(created_at, reply_hours, replied, now)
    solve = clock(created_at, solve_hours, solved_at, now)
    clocks = (first_reply, solve)
    return TicketSla(
        first_reply=first_reply,
        solve=solve,
        breached=any(c.state == "breached" for c in clocks),
        close=any(c.state == "close" for c in clocks),
    )


def targets() -> list[SlaTarget]:
    """Most urgent first."""
    return [
        SlaTarget(priority=p, first_reply_hours=r, solve_hours=s)
        for p, (r, s) in sorted(TARGET_HOURS.items(), key=lambda item: item[1])
    ]
