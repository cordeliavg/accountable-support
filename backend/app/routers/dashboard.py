"""The dashboard: ticket volume by week, median reply and solve times by priority, SLA breaches and satisfaction.

Everything is worked out from the tickets table, so the charts always match the tickets in the database.
Weeks start on Monday, in UTC.
"""

from dataclasses import dataclass, field
from datetime import UTC, date, datetime, timedelta
from statistics import median
from typing import Annotated

from fastapi import APIRouter, Depends, Query
from pydantic import BaseModel
from sqlalchemy import Connection, select

from app.db import utcnow
from app.deps import get_conn
from app.models.core import PRIORITIES, tickets
from app.models.satisfaction import satisfaction_surveys
from app.sla import TARGET_HOURS, ticket_sla

router = APIRouter(tags=["dashboard"])

Conn = Annotated[Connection, Depends(get_conn)]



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


def rounded(value: float | None) -> float | None:
    return None if value is None else round(value, 2)


def build_dashboard(conn: Connection, now: datetime, weeks: int) -> Dashboard:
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
        # The same SLA clocks as the ticket list and the ticket page, from app/sla.py.
        sla = ticket_sla(row.priority, row.created_at, row.first_answered_at, row.solved_at, now)
        reply_late = sla.first_reply.state == "breached"
        solve_late = sla.solve.state == "breached"

        if row.status != "Solved":
            open_now += 1
            # Past a target it still has to meet: no reply yet and late for one, or late to solve.
            if (sla.first_reply.done_at is None and reply_late) or solve_late:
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

    # A rating counts in the week the customer gave it. Surveys not rated yet are left out.
    rated = satisfaction_surveys.c.rated_at
    for rating, at in conn.execute(
        select(satisfaction_surveys.c.rating, rated).where(rated >= start, satisfaction_surveys.c.rating.is_not(None))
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
            first_reply_target_hours=TARGET_HOURS[p][0],
            solve_target_hours=TARGET_HOURS[p][1],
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
    )


@router.get("/dashboard")
def get_dashboard(
    conn: Conn,
    weeks: Annotated[int, Query(ge=1, le=52, description="How many weeks to show, ending with this week")] = 13,
) -> Dashboard:
    return build_dashboard(conn, utcnow(), weeks)
