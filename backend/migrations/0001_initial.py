"""The four tables as they were before sign-in. Skips any table that already exists, so an old
local database file passes through unchanged."""

from sqlalchemy import (
    Boolean,
    Column,
    ForeignKey,
    Integer,
    MetaData,
    String,
    Table,
    Text,
    inspect,
)
from sqlalchemy.engine import Connection


def _tables() -> MetaData:
    meta = MetaData()
    Table(
        "organizations",
        meta,
        Column("id", Integer, primary_key=True),
        Column("name", String, nullable=False),
        Column("website", String),
        Column("industry", String),
        Column("notes", Text),
        Column("created_at", String, nullable=False),
    )
    Table(
        "contacts",
        meta,
        Column("id", Integer, primary_key=True),
        Column("organization_id", Integer, ForeignKey("organizations.id"), nullable=False),
        Column("first_name", String, nullable=False),
        Column("last_name", String, nullable=False),
        Column("email", String),
        Column("phone", String),
        Column("job_title", String),
        Column("status", String, nullable=False),
        Column("created_at", String, nullable=False),
    )
    Table(
        "deals",
        meta,
        Column("id", Integer, primary_key=True),
        Column("name", String, nullable=False),
        Column("organization_id", Integer, ForeignKey("organizations.id"), nullable=False),
        Column("contact_id", Integer, ForeignKey("contacts.id")),
        Column("stage", String, nullable=False),
        Column("value", Integer, nullable=False),
        Column("probability", Integer, nullable=False),
        Column("close_date", String, nullable=False),
        Column("position", Integer, nullable=False),
        Column("created_at", String, nullable=False),
    )
    Table(
        "activities",
        meta,
        Column("id", Integer, primary_key=True),
        Column("type", String, nullable=False),
        Column("contact_id", Integer, ForeignKey("contacts.id")),
        Column("deal_id", Integer, ForeignKey("deals.id")),
        Column("description", Text, nullable=False),
        Column("occurred_at", String, nullable=False),
        Column("follow_up_date", String),
        Column("done", Boolean, nullable=False, default=False),
    )
    return meta


def upgrade(conn: Connection) -> None:
    existing = set(inspect(conn).get_table_names())
    for table in _tables().sorted_tables:
        if table.name not in existing:
            table.create(conn)
