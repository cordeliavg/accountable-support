"""Core sample data: the team, the 24 customer organizations and about 150 tickets with their timelines.

Dates are relative to ctx.now, so a fresh copy always looks current.
"""

import re
import unicodedata
from dataclasses import dataclass, field
from datetime import datetime, timedelta
from typing import Any

from sqlalchemy import Connection, insert

from app.db import insert_id
from app.models.core import agents, contacts, organizations, ticket_events, tickets
from app.seed import SeedContext
from app.seed.core_content import (
    AGENTS,
    CUSTOMER_ANSWERS,
    CUSTOMER_CONFIRMATIONS,
    INDUSTRY_AREAS,
    NOTES,
    ORGANIZATIONS,
    REPLIES_FIRST,
    REPLIES_FOLLOW_UP,
    REPLIES_SOLVED,
    TOPICS,
)

ORDER = 10
FIRST_TICKET_NUMBER = 1001
RANDOM_TICKETS = 142
HISTORY_DAYS = 91

# Targets used only to make the sample data realistic: first reply and solve, in hours.
TARGET_HOURS = {
    "Urgent": (1, 4),
    "High": (4, 24),
    "Normal": (8, 72),
    "Low": (24, 168),
}


def slug(text: str) -> str:
    ascii_text = unicodedata.normalize("NFKD", text).encode("ascii", "ignore").decode()
    return re.sub(r"[^a-z0-9]+", "", ascii_text.lower().replace("&", "and"))


def email_for(name: str, organization: str) -> str:
    first, *rest = name.split(" ")
    return f"{slug(first)}.{slug(rest[-1])}@{slug(organization)}.example"


@dataclass
class PlannedTicket:
    subject: str
    message: str
    contact_id: int
    priority: str
    status: str
    assignee_id: int | None
    created_at: datetime
    # Hours after creation for the first reply and for solving, when they happen.
    first_reply_after: float | None = None
    solved_after: float | None = None
    events: list[dict[str, Any]] = field(default_factory=list)


def seed(conn: Connection, ctx: SeedContext) -> None:
    rng = ctx.rng

    agent_ids = []
    for name, email in AGENTS:
        agent_ids.append(insert_id(conn, insert(agents).values(name=name, email=email)))
    agent_names = dict(zip(agent_ids, (a[0] for a in AGENTS), strict=True))

    contacts_by_org: dict[int, list[int]] = {}
    org_industry: dict[int, str] = {}
    for org_name, industry, main_name, main_title, others in ORGANIZATIONS:
        org_id = insert_id(conn, insert(organizations).values(name=org_name, industry=industry))
        org_industry[org_id] = industry
        contacts_by_org[org_id] = []
        for name, title in [(main_name, main_title), *others]:
            contact_id = insert_id(
                conn,
                insert(contacts).values(
                    organization_id=org_id, name=name, job_title=title, email=email_for(name, org_name)
                ),
            )
            contacts_by_org[org_id].append(contact_id)

    def pick_contact(org_id: int) -> int:
        ids = contacts_by_org[org_id]
        # The main contact raises most tickets.
        return ids[0] if rng.random() < 0.65 else rng.choice(ids[1:])

    def pick_topic(org_id: int) -> tuple[str, str]:
        area = rng.choice(INDUSTRY_AREAS[org_industry[org_id]])
        return rng.choice(TOPICS[area])

    # Some customers raise more tickets than others.
    org_ids = list(contacts_by_org)
    org_weights = [rng.choice([1, 1, 2, 2, 3, 4]) for _ in org_ids]

    planned: list[PlannedTicket] = []
    for _ in range(RANDOM_TICKETS):
        org_id = rng.choices(org_ids, org_weights)[0]
        subject, message = pick_topic(org_id)
        planned.append(plan_random_ticket(ctx, subject, message, pick_contact(org_id), agent_ids))

    # A few recent open tickets placed close to, or past, their targets.
    crafted = [
        ("Urgent", "New", 0.7, None),  # 42 minutes old, first reply due within the hour
        ("Urgent", "Open", 3.4, 0.4),  # answered, close to the 4 hour solve target
        ("High", "New", 5.5, None),  # first reply target missed
        ("High", "Open", 21.0, 1.5),  # close to the 1 day solve target
        ("Normal", "Waiting on customer", 66.0, 3.0),  # close to the 3 day solve target
        ("Normal", "Open", 80.0, 12.0),  # first reply late and solve target missed
        ("Low", "Open", 190.0, 20.0),  # past the 1 week solve target
        ("Low", "New", 20.0, None),  # close to the 1 day first reply target
    ]
    for priority, status, age_hours, first_reply_after in crafted:
        org_id = rng.choice(org_ids)
        subject, message = pick_topic(org_id)
        planned.append(
            PlannedTicket(
                subject=subject,
                message=message,
                contact_id=pick_contact(org_id),
                priority=priority,
                status=status,
                assignee_id=None if status == "New" and priority == "Low" else rng.choice(agent_ids),
                created_at=ctx.now - timedelta(hours=age_hours),
                first_reply_after=first_reply_after,
            )
        )

    planned.sort(key=lambda t: t.created_at)
    ticket_ids = []
    for number, plan in enumerate(planned, start=FIRST_TICKET_NUMBER):
        build_timeline(ctx, plan, agent_names)
        times = [e["created_at"] for e in plan.events]
        first_reply = next((e["created_at"] for e in plan.events if e["kind"] == "reply"), None)
        solved = next((e["created_at"] for e in plan.events if e.get("new_value") == "Solved"), None)
        conn.execute(
            insert(tickets).values(
                id=number,
                subject=plan.subject,
                contact_id=plan.contact_id,
                priority=plan.priority,
                status=plan.status,
                assignee_id=plan.assignee_id,
                created_at=plan.created_at,
                updated_at=max(times),
                first_answered_at=first_reply,
                solved_at=solved,
            )
        )
        conn.execute(insert(ticket_events), [{**e, "ticket_id": number} for e in plan.events])
        ticket_ids.append(number)

    ctx.data.update(agent_ids=agent_ids, organization_ids=org_ids, ticket_ids=ticket_ids)


def plan_random_ticket(
    ctx: SeedContext, subject: str, message: str, contact_id: int, agent_ids: list[int]
) -> PlannedTicket:
    rng, now = ctx.rng, ctx.now
    # A busier last fortnight keeps the open queue realistic.
    max_days = 14 if rng.random() < 0.25 else HISTORY_DAYS
    created_at = now - timedelta(hours=rng.uniform(1, max_days * 24))
    # Most tickets arrive during the working day.
    if rng.random() < 0.8:
        created_at = created_at.replace(hour=rng.randint(8, 17), minute=rng.randint(0, 59))
        if created_at.weekday() >= 5:
            created_at -= timedelta(days=created_at.weekday() - 4)
        if created_at > now - timedelta(minutes=30):
            created_at = now - timedelta(hours=rng.uniform(1, 6))

    priority = rng.choices(["Low", "Normal", "High", "Urgent"], [20, 45, 25, 10])[0]
    reply_target, solve_target = TARGET_HOURS[priority]
    age_hours = (now - created_at).total_seconds() / 3600

    def late_or_on_time(target: float) -> float:
        # Most targets are met; about one in five is missed.
        if rng.random() < 0.8:
            return target * rng.uniform(0.05, 0.9)
        return target * rng.uniform(1.05, 2.5)

    reply_hours = late_or_on_time(reply_target)
    solve_hours = max(late_or_on_time(solve_target), reply_hours + 0.5)

    if age_hours > 24 * 14:
        status = rng.choices(["Solved", "Waiting on customer", "Open"], [93, 4, 3])[0]
    elif age_hours > 24 * 3:
        status = rng.choices(["Solved", "Waiting on customer", "Open", "New"], [55, 20, 20, 5])[0]
    else:
        status = rng.choices(["Solved", "Waiting on customer", "Open", "New"], [20, 20, 30, 30])[0]

    # Keep everything in the past.
    if reply_hours >= age_hours:
        reply_hours = age_hours * rng.uniform(0.2, 0.6)
    if status == "Solved" and solve_hours >= age_hours:
        status = "Open"

    assignee_id: int | None = rng.choice(agent_ids)
    if status == "New" and rng.random() < 0.7:
        assignee_id = None

    return PlannedTicket(
        subject=subject,
        message=message,
        contact_id=contact_id,
        priority=priority,
        status=status,
        assignee_id=assignee_id,
        created_at=created_at,
        first_reply_after=None if status == "New" else reply_hours,
        solved_after=solve_hours if status == "Solved" else None,
    )


def build_timeline(ctx: SeedContext, plan: PlannedTicket, agent_names: dict[int, str]) -> None:
    """Writes the conversation and changes that lead to the ticket's current state."""
    rng, now = ctx.rng, ctx.now
    events = plan.events
    agent = plan.assignee_id

    def add(kind: str, at: datetime, **values: Any) -> None:
        events.append(
            {"kind": kind, "created_at": at, "agent_id": None, "contact_id": None, "body": None,
             "old_value": None, "new_value": None, **values}
        )

    def status_to(new: str, at: datetime, current: list[str]) -> None:
        if current[0] != new:
            add("status_change", at, agent_id=agent, old_value=current[0], new_value=new)
            current[0] = new

    created = plan.created_at
    add("customer_message", created, contact_id=plan.contact_id, body=plan.message)

    # Priority starts lower on some tickets and is raised after triage.
    initial_priority = plan.priority
    if plan.priority in ("High", "Urgent") and rng.random() < 0.2:
        initial_priority = "Normal"

    if agent is not None:
        assigned_at = created + timedelta(minutes=rng.uniform(2, 25))
        if plan.first_reply_after is not None:
            assigned_at = min(assigned_at, created + timedelta(hours=plan.first_reply_after * 0.5))
        assigned_at = min(assigned_at, now - timedelta(minutes=1))
        add("assignee_change", assigned_at, agent_id=agent, old_value="Unassigned", new_value=agent_names[agent])
        if initial_priority != plan.priority:
            add("priority_change", assigned_at + timedelta(seconds=30), agent_id=agent,
                old_value=initial_priority, new_value=plan.priority)

    if plan.first_reply_after is None:
        return

    status = ["New"]
    first_reply = created + timedelta(hours=plan.first_reply_after)
    if rng.random() < 0.3:
        add("note", created + (first_reply - created) * 0.7, agent_id=agent, body=rng.choice(NOTES))
    add("reply", first_reply, agent_id=agent, body=rng.choice(REPLIES_FIRST))

    end = created + timedelta(hours=plan.solved_after) if plan.solved_after else now - timedelta(minutes=5)
    if end <= first_reply:
        end = first_reply + timedelta(minutes=1)
    rounds = rng.choice([0, 1, 1, 2])
    if plan.status == "Waiting on customer" and rounds == 0:
        rounds = 1 if (end - first_reply) > timedelta(hours=1) else 0

    status_to("Waiting on customer" if rounds or plan.status == "Waiting on customer" else "Open", first_reply, status)

    # Each round: the customer answers, then the team replies.
    span = end - first_reply
    for i in range(rounds):
        answer_at = first_reply + span * ((2 * i + 1) / (2 * rounds + 1))
        reply_at = first_reply + span * ((2 * i + 2) / (2 * rounds + 1))
        last_round = i == rounds - 1
        confirms = last_round and plan.status == "Solved"
        answer = rng.choice(CUSTOMER_CONFIRMATIONS if confirms else CUSTOMER_ANSWERS)
        add("customer_message", answer_at, contact_id=plan.contact_id, body=answer)
        status_to("Open", answer_at, status)
        if confirms:
            break  # the closing reply below follows
        if last_round and plan.status == "Open" and rng.random() < 0.6:
            break  # waiting for the team to reply
        if rng.random() < 0.25:
            add("note", answer_at + (reply_at - answer_at) * 0.5, agent_id=agent, body=rng.choice(NOTES))
        add("reply", reply_at, agent_id=agent, body=rng.choice(REPLIES_FOLLOW_UP))
        if not (last_round and plan.status == "Open"):
            status_to("Waiting on customer", reply_at, status)

    if plan.status == "Solved":
        add("reply", end - timedelta(minutes=1), agent_id=agent, body=rng.choice(REPLIES_SOLVED))
        status_to("Solved", end, status)
    else:
        status_to(plan.status, max(e["created_at"] for e in events), status)

    events.sort(key=lambda e: e["created_at"])
