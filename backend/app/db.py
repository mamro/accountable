"""Database tables (SQLAlchemy Core) and engine creation."""
import os
from pathlib import Path

from sqlalchemy import (
    Boolean, Column, Integer, MetaData, String, Table, Text, create_engine, inspect,
)
from sqlalchemy.engine import Engine

metadata = MetaData()

organizations = Table(
    "organizations", metadata,
    Column("id", Integer, primary_key=True),
    Column("name", String, nullable=False),
    Column("website", String),
    Column("industry", String),
    Column("notes", Text),
    Column("created_at", String, nullable=False),
)

contacts = Table(
    "contacts", metadata,
    Column("id", Integer, primary_key=True),
    Column("organization_id", Integer, nullable=False),
    Column("first_name", String, nullable=False),
    Column("last_name", String, nullable=False),
    Column("email", String),
    Column("phone", String),
    Column("job_title", String),
    Column("status", String, nullable=False),
    Column("created_at", String, nullable=False),
)

deals = Table(
    "deals", metadata,
    Column("id", Integer, primary_key=True),
    Column("name", String, nullable=False),
    Column("organization_id", Integer, nullable=False),
    Column("contact_id", Integer),
    Column("stage", String, nullable=False),
    Column("value", Integer, nullable=False),
    Column("probability", Integer, nullable=False),
    Column("close_date", String, nullable=False),
    Column("position", Integer, nullable=False),
    Column("created_at", String, nullable=False),
)

activities = Table(
    "activities", metadata,
    Column("id", Integer, primary_key=True),
    Column("type", String, nullable=False),
    Column("contact_id", Integer),
    Column("deal_id", Integer),
    Column("description", Text, nullable=False),
    Column("occurred_at", String, nullable=False),
    Column("follow_up_date", String),
    Column("done", Boolean, nullable=False, default=False),
)

DEFAULT_DB_PATH = Path(__file__).resolve().parents[2] / "data" / "accountable.db"


def resolve_db_path(path: str | os.PathLike | None = None) -> Path:
    if path is not None:
        return Path(path)
    return Path(os.environ.get("ACCOUNTABLE_DB") or DEFAULT_DB_PATH)


def make_engine(path: Path) -> Engine:
    path.parent.mkdir(parents=True, exist_ok=True)
    return create_engine(f"sqlite:///{path.as_posix()}")


def is_new(engine: Engine) -> bool:
    """True when the database has none of our tables yet (a new file)."""
    return "organizations" not in inspect(engine).get_table_names()
