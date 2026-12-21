from fastapi import APIRouter, Depends, HTTPException, Response
from sqlalchemy import insert, select, update
from sqlalchemy.engine import Connection

from .. import clock, queries, rules
from ..db import contacts, insert_id, organizations
from ..schemas import ContactCreate, ContactUpdate
from .deps import User, current_user, get_conn

router = APIRouter()


def _check_org(conn: Connection, org_id: int) -> None:
    if conn.execute(select(organizations.c.id).where(organizations.c.id == org_id)).first() is None:
        raise HTTPException(422, detail="Choose an organization that exists.")


def _detail(conn: Connection, contact_id: int) -> dict:
    row = queries.get_contact_row(conn, contact_id)
    d = queries.contact_dict(row)
    d["deals"] = queries.list_deals(conn, clock.today(), contact_id=contact_id)
    d["timeline"] = queries.contact_timeline(conn, contact_id)
    return d


@router.get("/contacts")
def list_all(conn: Connection = Depends(get_conn)):
    return queries.list_contacts(conn)


@router.post("/contacts", status_code=201)
def create(
    body: ContactCreate,
    conn: Connection = Depends(get_conn),
    user: User = Depends(current_user),
):
    _check_org(conn, body.organization_id)
    new_id = insert_id(
        conn,
        insert(contacts).values(**body.model_dump(), created_at=clock.now(), **user.as_creator()),
    )
    return _detail(conn, new_id)


@router.get("/contacts/{contact_id}")
def get_one(contact_id: int, conn: Connection = Depends(get_conn)):
    return _detail(conn, contact_id)


@router.patch("/contacts/{contact_id}")
def edit(
    contact_id: int,
    body: ContactUpdate,
    conn: Connection = Depends(get_conn),
    user: User = Depends(current_user),
):
    row = queries.get_contact_row(conn, contact_id)
    values = body.model_dump(exclude_unset=True)
    new_org = values.get("organization_id")
    if new_org is not None and new_org != row.organization_id:
        _check_org(conn, new_org)
        n = rules.count_deals_with_contact(conn, contact_id)
        if n:
            noun = "deal" if n == 1 else "deals"
            raise HTTPException(
                409,
                detail=(
                    f"{row.first_name} {row.last_name} is the main contact on {n} {noun} of "
                    f"{row.organization_name}. Change {'that deal' if n == 1 else 'those deals'} first."
                ),
            )
    if values:
        conn.execute(
            update(contacts).where(contacts.c.id == contact_id).values(**values, **user.as_editor())
        )
    return _detail(conn, contact_id)


@router.get("/contacts/{contact_id}/delete-preview")
def delete_preview(contact_id: int, conn: Connection = Depends(get_conn)):
    queries.get_contact_row(conn, contact_id)
    return rules.preview(rules.plan_delete_contact(conn, contact_id))


@router.delete("/contacts/{contact_id}", status_code=204)
def delete(contact_id: int, conn: Connection = Depends(get_conn)):
    queries.get_contact_row(conn, contact_id)
    rules.delete_contact(conn, contact_id)
    return Response(status_code=204)
