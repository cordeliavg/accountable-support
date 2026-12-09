"""The dashboard: ticket volume by week, median reply and solve times by priority, SLA breaches and satisfaction.

Everything is worked out from the tickets table, so the charts always match the tickets in the database.
Weeks start on Monday, in UTC.
"""

from collections.abc import Iterable
from dataclasses import dataclass, field
from datetime import UTC, date, datetime, timedelta
from statistics import median
from typing import Annotated

from fastapi import APIRouter, Depends, Query
from pydantic import BaseModel
from sqlalchemy import Connection, Table, select

from app.db import metadata, utcnow
from app.deps import get_conn
from app.models.core import PRIORITIES, tickets

router = APIRouter(tags=["dashboard"])

Conn = Annotated[Connection, Depends(get_conn)]

# First reply and solve targets in calendar hours, from docs/intent.md (feature 3, SLA targets).
SLA_TARGET_HOURS: dict[str, tuple[float, float]] = {
    "Urgent": (1, 4),
    "High": (4, 24),
    "Normal": (8, 72),
    "Low": (24, 168),
}


class WeekStats(BaseModel):
    week_start: date
    created: int
    solved: int
    first_reply_breaches: int
    solve_breaches: int
    ratings: int
    satisfaction: float | None


class PriorityStats(BaseModel):
    priority: str
    first_reply_target_hours: float
    solve_target_hours: float
    answered: int
    solved: int
    median_first_reply_hours: float | None
    median_solve_hours: float | None


class Totals(BaseModel):
    created: int
    solved: int
    open_now: int
    open_past_target: int
    first_reply_breaches: int
    solve_breaches: int
    median_first_reply_hours: float | None
    median_solve_hours: float | None
    ratings: int
    satisfaction: float | None


class Dashboard(BaseModel):
    generated_at: datetime
    weeks: list[WeekStats]
    priorities: list[PriorityStats]
    totals: Totals
    # False until the customer satisfaction feature adds its ratings table.
    satisfaction_available: bool


@dataclass
class WeekTally:
    created: int = 0
    solved: int = 0
    first_reply_breaches: int = 0
    solve_breaches: int = 0
    scores: list[int] = field(default_factory=list)


def week_start(moment: datetime) -> date:
    if moment.tzinfo is None:  # stored as naive UTC
        moment = moment.replace(tzinfo=UTC)
    day = moment.astimezone(UTC).date()
    return day - timedelta(days=day.weekday())


def hours_between(start: datetime, end: datetime) -> float:
    return (end - start).total_seconds() / 3600


def find_ratings_table(tables: Iterable[Table]) -> Table | None:
    """The table that holds customer ratings, once the satisfaction feature has added one.

    It's the table with a ticket_id, an integer rating and when it was given (rated_at, submitted_at or
    created_at). Looking for it by shape keeps the dashboard working before and after that feature merges.
    """
    for table in tables:
        cols = table.c
        if "ticket_id" in cols and "rating" in cols and ratings_time_column(table) is not None:
            return table
    return None


def ratings_time_column(table: Table):
    # When it was rated comes first: a created_at may be when the survey link was made.
    for name in ("rated_at", "submitted_at", "created_at"):
        if name in table.c:
            return table.c[name]
    return None


def rounded(value: float | None) -> float | None:
    return None if value is None else round(value, 2)


def build_dashboard(conn: Connection, now: datetime, weeks: int, ratings_table: Table | None) -> Dashboard:
    first_week = week_start(now) - timedelta(weeks=weeks - 1)
    start = datetime(first_week.year, first_week.month, first_week.day, tzinfo=UTC)
    week_list = [first_week + timedelta(weeks=i) for i in range(weeks)]
    by_week = {w: WeekTally() for w in week_list}

    rows = conn.execute(
        select(
            tickets.c.priority, tickets.c.status, tickets.c.created_at, tickets.c.first_answered_at, tickets.c.solved_at
        )
    ).all()

    reply_hours: dict[str, list[float]] = {p: [] for p in PRIORITIES}
    solve_hours: dict[str, list[float]] = {p: [] for p in PRIORITIES}
    open_now = open_past_target = 0

    for row in rows:
        reply_target, solve_target = SLA_TARGET_HOURS[row.priority]
        reply_late = hours_between(row.created_at, row.first_answered_at or now) > reply_target
        solve_late = hours_between(row.created_at, row.solved_at or now) > solve_target

        if row.status != "Solved":
            open_now += 1
            if (row.first_answered_at is None and reply_late) or solve_late:
                open_past_target += 1

        if row.solved_at is not None and row.solved_at >= start:
            by_week[week_start(row.solved_at)].solved += 1

        if row.created_at < start:
            continue
        week = by_week[week_start(row.created_at)]
        week.created += 1
        # A ticket's breaches count in the week it was created.
        week.first_reply_breaches += reply_late
        week.solve_breaches += solve_late
        if row.first_answered_at is not None:
            reply_hours[row.priority].append(hours_between(row.created_at, row.first_answered_at))
        if row.solved_at is not None:
            solve_hours[row.priority].append(hours_between(row.created_at, row.solved_at))

    if ratings_table is not None:
        rated_at = ratings_time_column(ratings_table)
        assert rated_at is not None
        for rating, at in conn.execute(
            select(ratings_table.c.rating, rated_at).where(rated_at >= start, ratings_table.c.rating.is_not(None))
        ):
            if week_start(at) in by_week:
                by_week[week_start(at)].scores.append(rating)

    def med(values: list[float]) -> float | None:
        return rounded(median(values)) if values else None

    def average(scores: list[int]) -> float | None:
        return rounded(sum(scores) / len(scores)) if scores else None

    week_stats = [
        WeekStats(
            week_start=w,
            created=t.created,
            solved=t.solved,
            first_reply_breaches=t.first_reply_breaches,
            solve_breaches=t.solve_breaches,
            ratings=len(t.scores),
            satisfaction=average(t.scores),
        )
        for w, t in by_week.items()
    ]
    priority_stats = [
        PriorityStats(
            priority=p,
            first_reply_target_hours=SLA_TARGET_HOURS[p][0],
            solve_target_hours=SLA_TARGET_HOURS[p][1],
            answered=len(reply_hours[p]),
            solved=len(solve_hours[p]),
            median_first_reply_hours=med(reply_hours[p]),
            median_solve_hours=med(solve_hours[p]),
        )
        # Most urgent first.
        for p in reversed(PRIORITIES)
    ]
    all_scores = [s for t in by_week.values() for s in t.scores]
    totals = Totals(
        created=sum(w.created for w in week_stats),
        solved=sum(w.solved for w in week_stats),
        open_now=open_now,
        open_past_target=open_past_target,
        first_reply_breaches=sum(w.first_reply_breaches for w in week_stats),
        solve_breaches=sum(w.solve_breaches for w in week_stats),
        median_first_reply_hours=med([h for p in PRIORITIES for h in reply_hours[p]]),
        median_solve_hours=med([h for p in PRIORITIES for h in solve_hours[p]]),
        ratings=len(all_scores),
        satisfaction=average(all_scores),
    )
    return Dashboard(
        generated_at=now,
        weeks=week_stats,
        priorities=priority_stats,
        totals=totals,
        satisfaction_available=ratings_table is not None,
    )


@router.get("/dashboard")
def get_dashboard(
    conn: Conn,
    weeks: Annotated[int, Query(ge=1, le=52, description="How many weeks to show, ending with this week")] = 13,
) -> Dashboard:
    return build_dashboard(conn, utcnow(), weeks, find_ratings_table(metadata.tables.values()))

