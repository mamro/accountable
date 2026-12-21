"""Business rules: stages, late deals, expected revenue, stage changes, positions and deletes.

Everything that changes several rows at once lives here and runs inside the caller's
transaction, so a failure leaves nothing half done.
"""

from datetime import date
from typing import Optional, TypedDict

from sqlalchemy import and_, delete, func, insert, or_, select, update
from sqlalchemy.engine import Connection

from .auth import User
from .db import activities, contacts, deals, organizations


class Stage(TypedDict):
    id: str
    label: str
    probability: int
    open: bool
    order: int


STAGES: list[Stage] = [
    {"id": "new", "label": "New", "probability": 10, "open": True, "order": 0},
    {
        "id": "qualified",
        "label": "Qualified",
        "probability": 25,
        "open": True,
        "order": 1,
    },
    {
        "id": "proposal",
        "label": "Proposal",
        "probability": 50,
        "open": True,
        "order": 2,
    },
    {
        "id": "negotiation",
        "label": "Negotiation",
        "probability": 75,
        "open": True,
        "order": 3,
    },
    {"id": "won", "label": "Won", "probability": 100, "open": False, "order": 4},
    {"id": "lost", "label": "Lost", "probability": 0, "open": False, "order": 5},
]
STAGE_BY_ID = {s["id"]: s for s in STAGES}
OPEN_STAGES = [s["id"] for s in STAGES if s["open"]]
CONTACT_STATUSES = ["lead", "qualified", "customer"]
ACTIVITY_TYPES = ["note", "call", "email", "stage_change"]


def default_probability(stage: str) -> int:
    return STAGE_BY_ID[stage]["probability"]


def stage_label(stage: str) -> str:
    return STAGE_BY_ID[stage]["label"]


def is_open(stage: str) -> bool:
    return STAGE_BY_ID[stage]["open"]


def is_late(stage: str, close_date: str, today: date) -> bool:
    """Open and closing before today. A deal closing today is not late."""
    return is_open(stage) and date.fromisoformat(close_date) < today


def expected_revenue(value: int, probability: int) -> float:
    return value * probability / 100


# ---- positions --------------------------------------------------------------


def column_ids(conn: Connection, stage: str, exclude: Optional[int] = None) -> list[int]:
    q = select(deals.c.id).where(deals.c.stage == stage).order_by(deals.c.position, deals.c.id)
    ids = [r[0] for r in conn.execute(q)]
    return [i for i in ids if i != exclude]


def renumber(conn: Connection, stage: str) -> None:
    for pos, deal_id in enumerate(column_ids(conn, stage)):
        conn.execute(update(deals).where(deals.c.id == deal_id).values(position=pos))


def place(conn: Connection, deal_id: int, stage: str, index: Optional[int]) -> None:
    """Put a deal at `index` in `stage` (bottom when None) and renumber that column."""
    ids = column_ids(conn, stage, exclude=deal_id)
    at = len(ids) if index is None else max(0, min(index, len(ids)))
    ids.insert(at, deal_id)
    for pos, i in enumerate(ids):
        values = {"position": pos}
        if i == deal_id:
            values["stage"] = stage
        conn.execute(update(deals).where(deals.c.id == i).values(**values))


def positions(conn: Connection, stages: list[str]) -> dict[int, tuple[str, int]]:
    q = select(deals.c.id, deals.c.stage, deals.c.position).where(deals.c.stage.in_(stages))
    return {r.id: (r.stage, r.position) for r in conn.execute(q)}


# ---- stage changes ----------------------------------------------------------


def log_stage_change(
    conn: Connection, deal_id: int, old: str, new: str, now: str, user: User
) -> None:
    conn.execute(
        insert(activities).values(
            type="stage_change",
            contact_id=None,
            deal_id=deal_id,
            description=f"Moved from {stage_label(old)} to {stage_label(new)}",
            occurred_at=now,
            follow_up_date=None,
            done=False,
            **user.as_creator(),
        )
    )


def apply_stage_change(
    conn: Connection,
    deal,
    new_stage: str,
    today: date,
    now: str,
    user: User,
    probability: Optional[int] = None,
    close_date: Optional[str] = None,
    index: Optional[int] = None,
) -> None:
    """The four rules for a deal that changes stage. `probability` and `close_date` are
    only passed when the request set them by hand."""
    values = {
        "probability": probability if probability is not None else default_probability(new_stage),
        **user.as_editor(),
    }
    if close_date is not None:
        values["close_date"] = close_date
    elif not is_open(new_stage):
        values["close_date"] = today.isoformat()
    conn.execute(update(deals).where(deals.c.id == deal.id).values(**values))
    log_stage_change(conn, deal.id, deal.stage, new_stage, now, user)
    place(conn, deal.id, new_stage, index)
    renumber(conn, deal.stage)


# ---- delete plans: preview and delete share these -------------------------------


def _ids(conn: Connection, q) -> list[int]:
    return [r[0] for r in conn.execute(q)]


def plan_delete_deal(conn: Connection, deal_id: int) -> dict:
    return {
        "deals": [deal_id],
        "activities": _ids(conn, select(activities.c.id).where(activities.c.deal_id == deal_id)),
    }


def plan_delete_contact(conn: Connection, contact_id: int) -> dict:
    mine = activities.c.contact_id == contact_id
    return {
        "activities": _ids(
            conn,
            select(activities.c.id).where(and_(mine, activities.c.deal_id.is_(None))),
        ),
        "unlink_activities": _ids(
            conn,
            select(activities.c.id).where(and_(mine, activities.c.deal_id.is_not(None))),
        ),
        "unlink_deals": _ids(conn, select(deals.c.id).where(deals.c.contact_id == contact_id)),
    }


def plan_delete_organization(conn: Connection, org_id: int) -> dict:
    contact_ids = _ids(conn, select(contacts.c.id).where(contacts.c.organization_id == org_id))
    deal_ids = _ids(conn, select(deals.c.id).where(deals.c.organization_id == org_id))
    conditions = []
    if contact_ids:
        conditions.append(activities.c.contact_id.in_(contact_ids))
    if deal_ids:
        conditions.append(activities.c.deal_id.in_(deal_ids))
    activity_ids = _ids(conn, select(activities.c.id).where(or_(*conditions))) if conditions else []
    return {"contacts": contact_ids, "deals": deal_ids, "activities": activity_ids}


def preview(plan: dict) -> dict:
    return {key: len(ids) for key, ids in plan.items()}


def _remove(conn: Connection, table, ids: list[int]) -> None:
    if ids:
        conn.execute(delete(table).where(table.c.id.in_(ids)))


def delete_deal(conn: Connection, deal_id: int) -> None:
    stage = conn.execute(select(deals.c.stage).where(deals.c.id == deal_id)).scalar_one()
    plan = plan_delete_deal(conn, deal_id)
    _remove(conn, activities, plan["activities"])
    _remove(conn, deals, plan["deals"])
    renumber(conn, stage)


def delete_contact(conn: Connection, contact_id: int) -> None:
    plan = plan_delete_contact(conn, contact_id)
    _remove(conn, activities, plan["activities"])
    if plan["unlink_activities"]:
        conn.execute(
            update(activities)
            .where(activities.c.id.in_(plan["unlink_activities"]))
            .values(contact_id=None)
        )
    if plan["unlink_deals"]:
        conn.execute(
            update(deals).where(deals.c.id.in_(plan["unlink_deals"])).values(contact_id=None)
        )
    conn.execute(delete(contacts).where(contacts.c.id == contact_id))


def delete_organization(conn: Connection, org_id: int) -> None:
    plan = plan_delete_organization(conn, org_id)
    stages = {
        r[0] for r in conn.execute(select(deals.c.stage).where(deals.c.organization_id == org_id))
    }
    _remove(conn, activities, plan["activities"])
    _remove(conn, deals, plan["deals"])
    _remove(conn, contacts, plan["contacts"])
    conn.execute(delete(organizations).where(organizations.c.id == org_id))
    for stage in stages:
        renumber(conn, stage)


def count_deals_with_contact(conn: Connection, contact_id: int) -> int:
    return conn.execute(
        select(func.count()).select_from(deals).where(deals.c.contact_id == contact_id)
    ).scalar_one()
