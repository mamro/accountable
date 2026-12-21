"""The top-bar search: a few matches each of organizations, contacts and deals."""

from fastapi import APIRouter, Depends
from pydantic import BaseModel
from sqlalchemy import func, select
from sqlalchemy.engine import Connection

from ..db import contacts, deals, organizations
from .deps import get_conn

router = APIRouter()

PER_GROUP = 5


class NamedRecord(BaseModel):
    id: int
    name: str


class RecordInOrganization(NamedRecord):
    organization_name: str


class SearchResults(BaseModel):
    organizations: list[NamedRecord]
    contacts: list[RecordInOrganization]
    deals: list[RecordInOrganization]


def _contains(column, text: str):
    """Case-insensitive "contains" where `%` and `_` in the text are plain characters."""
    return func.lower(column).contains(text, autoescape=True)


def _organizations(conn: Connection, text: str) -> list[dict]:
    q = (
        select(organizations.c.id, organizations.c.name)
        .where(_contains(organizations.c.name, text))
        .order_by(func.lower(organizations.c.name), organizations.c.id)
        .limit(PER_GROUP)
    )
    return [{"id": r.id, "name": r.name} for r in conn.execute(q)]


def _contacts(conn: Connection, text: str) -> list[dict]:
    full_name = contacts.c.first_name + " " + contacts.c.last_name
    q = (
        select(
            contacts.c.id,
            full_name.label("name"),
            organizations.c.name.label("organization_name"),
        )
        .join(organizations, contacts.c.organization_id == organizations.c.id)
        .where(
            _contains(contacts.c.first_name, text)
            | _contains(contacts.c.last_name, text)
            | _contains(full_name, text)
        )
        .order_by(
            func.lower(contacts.c.first_name), func.lower(contacts.c.last_name), contacts.c.id
        )
        .limit(PER_GROUP)
    )
    return [r._asdict() for r in conn.execute(q)]


def _deals(conn: Connection, text: str) -> list[dict]:
    q = (
        select(deals.c.id, deals.c.name, organizations.c.name.label("organization_name"))
        .join(organizations, deals.c.organization_id == organizations.c.id)
        .where(_contains(deals.c.name, text))
        .order_by(func.lower(deals.c.name), deals.c.id)
        .limit(PER_GROUP)
    )
    return [r._asdict() for r in conn.execute(q)]


@router.get("/search", response_model=SearchResults)
def search(q: str = "", conn: Connection = Depends(get_conn)):
    text = q.strip().lower()
    if not text:
        return {"organizations": [], "contacts": [], "deals": []}
    return {
        "organizations": _organizations(conn, text),
        "contacts": _contacts(conn, text),
        "deals": _deals(conn, text),
    }
