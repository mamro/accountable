from fastapi import APIRouter, Depends, HTTPException, Response
from sqlalchemy import func, insert, select, update
from sqlalchemy.engine import Connection

from .. import clock, queries, rules
from ..db import insert_id, organizations
from ..schemas import OrganizationCreate, OrganizationUpdate
from .deps import User, current_user, get_conn

router = APIRouter()


def _check_unique(conn: Connection, name: str, exclude_id: int | None = None) -> None:
    q = select(organizations.c.id).where(func.lower(organizations.c.name) == name.lower())
    if exclude_id is not None:
        q = q.where(organizations.c.id != exclude_id)
    if conn.execute(q).first():
        raise HTTPException(422, detail="An organization with this name already exists.")


def _detail(conn: Connection, org_id: int) -> dict:
    row = queries.get_org_row(conn, org_id)
    d = queries.org_dict(row)
    d["contacts"] = queries.list_contacts(conn, organization_id=org_id)
    d["deals"] = queries.list_deals(conn, clock.today(), organization_id=org_id)
    d["contact_count"] = len(d["contacts"])
    d["open_deal_count"] = sum(1 for x in d["deals"] if rules.is_open(x["stage"]))
    return d


@router.get("/organizations")
def list_all(conn: Connection = Depends(get_conn)):
    return queries.list_organizations(conn)


@router.post("/organizations", status_code=201)
def create(
    body: OrganizationCreate,
    conn: Connection = Depends(get_conn),
    user: User = Depends(current_user),
):
    _check_unique(conn, body.name)
    new_id = insert_id(
        conn,
        insert(organizations).values(
            **body.model_dump(), created_at=clock.now(), **user.as_creator()
        ),
    )
    return _detail(conn, new_id)


@router.get("/organizations/{org_id}")
def get_one(org_id: int, conn: Connection = Depends(get_conn)):
    return _detail(conn, org_id)


@router.patch("/organizations/{org_id}")
def edit(
    org_id: int,
    body: OrganizationUpdate,
    conn: Connection = Depends(get_conn),
    user: User = Depends(current_user),
):
    queries.get_org_row(conn, org_id)
    values = body.model_dump(exclude_unset=True)
    if "name" in values:
        _check_unique(conn, values["name"], exclude_id=org_id)
    if values:
        conn.execute(
            update(organizations)
            .where(organizations.c.id == org_id)
            .values(**values, **user.as_editor())
        )
    return _detail(conn, org_id)


@router.get("/organizations/{org_id}/delete-preview")
def delete_preview(org_id: int, conn: Connection = Depends(get_conn)):
    queries.get_org_row(conn, org_id)
    return rules.preview(rules.plan_delete_organization(conn, org_id))


@router.delete("/organizations/{org_id}", status_code=204)
def delete(org_id: int, conn: Connection = Depends(get_conn)):
    queries.get_org_row(conn, org_id)
    rules.delete_organization(conn, org_id)
    return Response(status_code=204)
