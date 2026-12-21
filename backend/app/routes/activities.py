from fastapi import APIRouter, Depends, HTTPException, Response
from sqlalchemy import delete as sa_delete, insert, select, update
from sqlalchemy.engine import Connection

from .. import clock, queries
from ..db import activities, contacts, deals, insert_id
from ..schemas import ActivityCreate, ActivityUpdate
from .deps import User, current_user, get_conn

router = APIRouter()


def _deal_contact(conn: Connection, deal_id: int):
    row = conn.execute(select(deals.c.contact_id).where(deals.c.id == deal_id)).first()
    if row is None:
        raise HTTPException(422, detail="Choose a deal that exists.")
    return row[0]


def _check_contact(conn: Connection, contact_id: int) -> None:
    if conn.execute(select(contacts.c.id).where(contacts.c.id == contact_id)).first() is None:
        raise HTTPException(422, detail="Choose a contact that exists.")


@router.post("/activities", status_code=201)
def create(
    body: ActivityCreate,
    conn: Connection = Depends(get_conn),
    user: User = Depends(current_user),
):
    values = body.model_dump()
    if values["contact_id"] is None and values["deal_id"] is None:
        raise HTTPException(422, detail="Log the activity on a contact or a deal.")
    if values["deal_id"] is not None:
        main = _deal_contact(conn, values["deal_id"])
        if values["contact_id"] is None:
            values["contact_id"] = main
    if values["contact_id"] is not None:
        _check_contact(conn, values["contact_id"])
    values["occurred_at"] = values["occurred_at"] or clock.now()
    if values["follow_up_date"] is None:
        values["done"] = False
    new_id = insert_id(conn, insert(activities).values(**values, **user.as_creator()))
    return queries.activity_dict(queries.get_activity_row(conn, new_id))


@router.patch("/activities/{activity_id}")
def edit(
    activity_id: int,
    body: ActivityUpdate,
    conn: Connection = Depends(get_conn),
    user: User = Depends(current_user),
):
    row = queries.get_activity_row(conn, activity_id)
    if row.type == "stage_change":
        raise HTTPException(
            409, detail="Stage changes are recorded automatically and cannot be edited."
        )
    values = body.model_dump(exclude_unset=True)
    if values.get("description", "x") is None or values.get("occurred_at", "x") is None:
        raise HTTPException(422, detail="Description and time cannot be empty.")
    contact_id = values["contact_id"] if "contact_id" in values else row.contact_id
    deal_id = values["deal_id"] if "deal_id" in values else row.deal_id
    if contact_id is None and deal_id is None:
        raise HTTPException(422, detail="Log the activity on a contact or a deal.")
    if values.get("deal_id") is not None:
        _deal_contact(conn, values["deal_id"])
    if values.get("contact_id") is not None:
        _check_contact(conn, values["contact_id"])
    follow = values["follow_up_date"] if "follow_up_date" in values else row.follow_up_date
    if follow is None:
        values["done"] = False
    if values:
        conn.execute(
            update(activities)
            .where(activities.c.id == activity_id)
            .values(**values, **user.as_editor())
        )
    return queries.activity_dict(queries.get_activity_row(conn, activity_id))


@router.delete("/activities/{activity_id}", status_code=204)
def delete(activity_id: int, conn: Connection = Depends(get_conn)):
    row = queries.get_activity_row(conn, activity_id)
    if row.type == "stage_change":
        raise HTTPException(
            409,
            detail="Stage changes are removed with their deal and cannot be deleted on their own.",
        )
    conn.execute(sa_delete(activities).where(activities.c.id == activity_id))
    return Response(status_code=204)
