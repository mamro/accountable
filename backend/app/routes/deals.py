from fastapi import APIRouter, Depends, HTTPException, Response
from sqlalchemy import insert, select, update
from sqlalchemy.engine import Connection

from .. import clock, queries, rules
from ..db import contacts, deals, insert_id, organizations
from ..schemas import DealCreate, DealMove, DealUpdate
from .deps import User, current_user, get_conn

router = APIRouter()


def _check_links(conn: Connection, org_id: int, contact_id: int | None) -> None:
    if conn.execute(select(organizations.c.id).where(organizations.c.id == org_id)).first() is None:
        raise HTTPException(422, detail="Choose an organization that exists.")
    if contact_id is not None:
        row = conn.execute(
            select(contacts.c.organization_id).where(contacts.c.id == contact_id)
        ).first()
        if row is None or row[0] != org_id:
            raise HTTPException(422, detail="Choose a main contact from the same organization.")


def _detail(conn: Connection, deal_id: int) -> dict:
    d = queries.deal_dict(queries.get_deal_row(conn, deal_id), clock.today())
    d["timeline"] = queries.deal_timeline(conn, deal_id)
    return d


@router.get("/deals")
def list_all(conn: Connection = Depends(get_conn)):
    return queries.list_deals(conn, clock.today())


@router.post("/deals", status_code=201)
def create(
    body: DealCreate,
    conn: Connection = Depends(get_conn),
    user: User = Depends(current_user),
):
    _check_links(conn, body.organization_id, body.contact_id)
    values = body.model_dump(exclude={"position"})
    if values["probability"] is None:
        values["probability"] = rules.default_probability(body.stage)
    new_id = insert_id(
        conn,
        insert(deals).values(**values, position=0, created_at=clock.now(), **user.as_creator()),
    )
    rules.place(conn, new_id, body.stage, body.position)
    return _detail(conn, new_id)


@router.get("/deals/{deal_id}")
def get_one(deal_id: int, conn: Connection = Depends(get_conn)):
    return _detail(conn, deal_id)


@router.patch("/deals/{deal_id}")
def edit(
    deal_id: int,
    body: DealUpdate,
    conn: Connection = Depends(get_conn),
    user: User = Depends(current_user),
):
    row = queries.get_deal_row(conn, deal_id)
    values = body.model_dump(exclude_unset=True)
    if (
        values.get("name", "x") is None
        or values.get("value", 0) is None
        or values.get("close_date", "x") is None
    ):
        raise HTTPException(422, detail="Name, value and close date cannot be empty.")
    org_id = values.get("organization_id", row.organization_id)
    contact_id = values["contact_id"] if "contact_id" in values else row.contact_id
    if "organization_id" in values or "contact_id" in values:
        _check_links(conn, org_id, contact_id)

    new_stage = values.pop("stage", None)
    # A value counts as "set by hand" when the request carries it and it differs from the stored one.
    hand_prob = values.get("probability")
    if hand_prob is not None and hand_prob == row.probability:
        hand_prob = None
    hand_close = values.get("close_date")
    if hand_close is not None and hand_close == row.close_date:
        hand_close = None

    if new_stage is not None and new_stage != row.stage:
        values.pop("probability", None)
        values.pop("close_date", None)
        if values:
            conn.execute(
                update(deals).where(deals.c.id == deal_id).values(**values, **user.as_editor())
            )
        rules.apply_stage_change(
            conn,
            row,
            new_stage,
            clock.today(),
            clock.now(),
            user,
            probability=hand_prob,
            close_date=hand_close,
        )
    elif values:
        conn.execute(
            update(deals).where(deals.c.id == deal_id).values(**values, **user.as_editor())
        )
    return _detail(conn, deal_id)


@router.post("/deals/{deal_id}/move")
def move(
    deal_id: int,
    body: DealMove,
    conn: Connection = Depends(get_conn),
    user: User = Depends(current_user),
):
    row = queries.get_deal_row(conn, deal_id)
    before = rules.positions(conn, list({row.stage, body.stage}))
    if body.stage == row.stage:
        rules.place(conn, deal_id, body.stage, body.index)
    else:
        rules.apply_stage_change(
            conn, row, body.stage, clock.today(), clock.now(), user, index=body.index
        )
    after = rules.positions(conn, list({row.stage, body.stage}))
    changed = [i for i, pos in after.items() if before.get(i) != pos]
    if deal_id in changed:
        conn.execute(update(deals).where(deals.c.id == deal_id).values(**user.as_editor()))
    return queries.list_deals(conn, clock.today(), ids=changed)


@router.get("/deals/{deal_id}/delete-preview")
def delete_preview(deal_id: int, conn: Connection = Depends(get_conn)):
    queries.get_deal_row(conn, deal_id)
    return rules.preview(rules.plan_delete_deal(conn, deal_id))


@router.delete("/deals/{deal_id}", status_code=204)
def delete(deal_id: int, conn: Connection = Depends(get_conn)):
    queries.get_deal_row(conn, deal_id)
    rules.delete_deal(conn, deal_id)
    return Response(status_code=204)
