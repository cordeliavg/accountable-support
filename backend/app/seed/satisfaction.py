"""Sample satisfaction ratings: a survey link for every solved ticket, and ratings on most of them.

Tickets solved late, or answered late, tend to get lower scores, so the dashboard has something to show.
"""

import random
from datetime import timedelta

from sqlalchemy import Connection, insert, select

from app.models.core import tickets
from app.models.satisfaction import satisfaction_surveys
from app.seed import SEED, SeedContext
from app.seed.core import TARGET_HOURS

ORDER = 50
RATED_SHARE = 0.85
COMMENT_SHARE = 0.6

COMMENTS = {
    5: [
        "Sorted quickly and explained clearly. Thank you.",
        "Really helpful, and you kept us updated the whole way through.",
        "Fixed before our lunch service started. Much appreciated.",
        "Great service as always.",
        "Clear answer and no jargon. Exactly what we needed.",
        "Thanks for staying on it until it was properly fixed.",
    ],
    4: [
        "Good fix. It took a little longer than I hoped, but it works now.",
        "Helpful, thanks. A heads-up on the cause would have been nice.",
        "All working again. Thanks for the quick reply.",
        "Solved, and the explanation helped our staff.",
    ],
    3: [
        "Fixed in the end, but we had to chase for an update.",
        "It works now, though it took a few days.",
        "OK. I'd like to know how to stop it happening again.",
    ],
    2: [
        "Too slow for something that stopped us taking orders.",
        "We had to explain the problem three times.",
        "It's working, but nobody told us when it was fixed.",
    ],
    1: [
        "We lost a full day of bookings waiting for a reply.",
        "Still not happy. The same problem came back the next week.",
    ],
}


def pick_score(rng: random.Random, late: bool) -> int:
    weights = [2, 4, 12, 30, 52] if not late else [12, 22, 30, 22, 14]
    return rng.choices([1, 2, 3, 4, 5], weights=weights)[0]


def seed(conn: Connection, ctx: SeedContext) -> None:
    # A random generator of its own, so the ratings don't change other features' sample data.
    rng = random.Random(f"{SEED}-satisfaction")
    solved = conn.execute(
        select(tickets.c.id, tickets.c.priority, tickets.c.created_at, tickets.c.first_answered_at, tickets.c.solved_at)
        .where(tickets.c.status == "Solved")
        .order_by(tickets.c.id)
    ).all()

    rows = []
    for t in solved:
        reply_target, solve_target = TARGET_HOURS[t.priority]
        late = t.solved_at - t.created_at > timedelta(hours=solve_target) or (
            t.first_answered_at is not None and t.first_answered_at - t.created_at > timedelta(hours=reply_target)
        )
        row = {
            "ticket_id": t.id,
            "token": f"{rng.getrandbits(128):032x}",
            "created_at": t.solved_at,
            "rating": None,
            "comment": None,
            "rated_at": None,
        }
        rated_at = t.solved_at + timedelta(hours=rng.uniform(0.5, 48))
        if rng.random() < RATED_SHARE and rated_at < ctx.now:
            score = pick_score(rng, late)
            row["rating"] = score
            row["rated_at"] = rated_at
            if rng.random() < COMMENT_SHARE or score <= 2:
                row["comment"] = rng.choice(COMMENTS[score])
        rows.append(row)

    if rows:
        conn.execute(insert(satisfaction_surveys), rows)
