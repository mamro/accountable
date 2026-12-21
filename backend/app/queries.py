"""Reading records and turning rows into the JSON shapes the API returns."""

from datetime import date
from typing import Optional

from fastapi import HTTPException
from sqlalchemy import and_, func, or_, select
from sqlalchemy.engine import Connection

from . import rules
from .db import AUTHOR_COLUMNS, activities, contacts, deals, organizations


def full_name(first: Optional[str], last: Optional[str]) -> Optional[str]:
    if first is None:
        return None
    return f"{first} {last}"


def authors(row) -> dict:
    return {name: getattr(row, name) for name in AUTHOR_COLUMNS}


def not_found(what: str) -> HTTPException:
    return HTTPException(status_code=404, detail=f"That {what} was not found.")


# ---- organizations ----------------------------------------------------------


def org_dict(row) -> dict:
    return {
        "id": row.id,
        "name": row.name,
        "website": row.website,
        "industry": row.industry,
        "notes": row.notes,
        "created_at": row.created_at,
        **authors(row),
    }


def list_organizations(conn: Connection) -> list[dict]:
    out = []
    for row in conn.execute(select(organizations).order_by(func.lower(organizations.c.name))):
        d = org_dict(row)
        d["contact_count"] = conn.execute(
            select(func.count()).select_from(contacts).where(contacts.c.organization_id == row.id)
        ).scalar_one()
        d["open_deal_count"] = conn.execute(
            select(func.count())
            .select_from(deals)
            .where(
                and_(
                    deals.c.organization_id == row.id,
                    deals.c.stage.in_(rules.OPEN_STAGES),
                )
            )
        ).scalar_one()
        out.append(d)
    return out


def get_org_row(conn: Connection, org_id: int):
    row = conn.execute(select(organizations).where(organizations.c.id == org_id)).first()
    if row is None:
        raise not_found("organization")
    return row


# ---- contacts ---------------------------------------------------------------


def contact_dict(row) -> dict:
    return {
        "id": row.id,
        "organization_id": row.organization_id,
        "organization_name": getattr(row, "organization_name", None),
        "first_name": row.first_name,
        "last_name": row.last_name,
        "name": f"{row.first_name} {row.last_name}",
        "email": row.email,
        "phone": row.phone,
        "job_title": row.job_title,
        "status": row.status,
        "created_at": row.created_at,
        **authors(row),
    }


def contact_select():
    return select(contacts, organizations.c.name.label("organization_name")).select_from(
        contacts.join(organizations, contacts.c.organization_id == organizations.c.id)
    )


def list_contacts(conn: Connection, organization_id: Optional[int] = None) -> list[dict]:
    q = contact_select()
    if organization_id is not None:
        q = q.where(contacts.c.organization_id == organization_id)
    q = q.order_by(
        func.lower(contacts.c.first_name),
        func.lower(contacts.c.last_name),
        contacts.c.id,
    )
    return [contact_dict(r) for r in conn.execute(q)]


def get_contact_row(conn: Connection, contact_id: int):
    row = conn.execute(contact_select().where(contacts.c.id == contact_id)).first()
    if row is None:
        raise not_found("contact")
    return row


# ---- deals ------------------------------------------------------------------


def deal_select():
    return select(
        deals,
        organizations.c.name.label("organization_name"),
        contacts.c.first_name.label("cf"),
        contacts.c.last_name.label("cl"),
    ).select_from(
        deals.join(organizations, deals.c.organization_id == organizations.c.id).outerjoin(
            contacts, deals.c.contact_id == contacts.c.id
        )
    )


def deal_dict(row, today: date) -> dict:
    return {
        "id": row.id,
        "name": row.name,
        "organization_id": row.organization_id,
        "organization_name": row.organization_name,
        "contact_id": row.contact_id,
        "contact_name": full_name(row.cf, row.cl),
        "stage": row.stage,
        "value": row.value,
        "probability": row.probability,
        "expected_revenue": rules.expected_revenue(row.value, row.probability),
        "close_date": row.close_date,
        "position": row.position,
        "is_late": rules.is_late(row.stage, row.close_date, today),
        "created_at": row.created_at,
        **authors(row),
    }


def list_deals(
    conn: Connection,
    today: date,
    organization_id: Optional[int] = None,
    contact_id: Optional[int] = None,
    ids: Optional[list[int]] = None,
) -> list[dict]:
    q = deal_select()
    if organization_id is not None:
        q = q.where(deals.c.organization_id == organization_id)
    if contact_id is not None:
        q = q.where(deals.c.contact_id == contact_id)
    if ids is not None:
        q = q.where(deals.c.id.in_(ids))
    q = q.order_by(deals.c.close_date, deals.c.id)
    return [deal_dict(r, today) for r in conn.execute(q)]


def get_deal_row(conn: Connection, deal_id: int):
    row = conn.execute(deal_select().where(deals.c.id == deal_id)).first()
    if row is None:
        raise not_found("deal")
    return row


# ---- activities -------------------------------------------------------------


def activity_select():
    return select(
        activities,
        contacts.c.first_name.label("cf"),
        contacts.c.last_name.label("cl"),
        deals.c.name.label("deal_name"),
    ).select_from(
        activities.outerjoin(contacts, activities.c.contact_id == contacts.c.id).outerjoin(
            deals, activities.c.deal_id == deals.c.id
        )
    )


def activity_dict(row) -> dict:
    return {
        "id": row.id,
        "type": row.type,
        "contact_id": row.contact_id,
        "contact_name": full_name(row.cf, row.cl),
        "deal_id": row.deal_id,
        "deal_name": row.deal_name,
        "description": row.description,
        "occurred_at": row.occurred_at,
        "follow_up_date": row.follow_up_date,
        "done": bool(row.done),
        **authors(row),
    }


ACTIVITY_ORDER = (activities.c.occurred_at.desc(), activities.c.id.desc())


def get_activity_row(conn: Connection, activity_id: int):
    row = conn.execute(activity_select().where(activities.c.id == activity_id)).first()
    if row is None:
        raise not_found("activity")
    return row


def contact_timeline(conn: Connection, contact_id: int) -> list[dict]:
    deal_ids = [
        r[0] for r in conn.execute(select(deals.c.id).where(deals.c.contact_id == contact_id))
    ]
    cond = activities.c.contact_id == contact_id
    if deal_ids:
        cond = or_(
            cond,
            and_(activities.c.type == "stage_change", activities.c.deal_id.in_(deal_ids)),
        )
    q = activity_select().where(cond).order_by(*ACTIVITY_ORDER)
    return [activity_dict(r) for r in conn.execute(q)]


def deal_timeline(conn: Connection, deal_id: int) -> list[dict]:
    q = activity_select().where(activities.c.deal_id == deal_id).order_by(*ACTIVITY_ORDER)
    return [activity_dict(r) for r in conn.execute(q)]
