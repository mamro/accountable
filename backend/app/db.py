"""Database tables (SQLAlchemy Core) and engine creation."""

from pathlib import Path

from sqlalchemy import (
    Boolean,
    Column,
    ForeignKey,
    Integer,
    MetaData,
    String,
    Table,
    Text,
    create_engine,
    event,
)
from sqlalchemy.engine import Connection, Engine
from sqlalchemy.sql.dml import Insert

from .settings import Settings

metadata = MetaData()

# Who added and last changed a record. Ids are strings because Supabase's user ids are UUIDs.
AUTHOR_COLUMNS = ("created_by_id", "created_by_email", "updated_by_id", "updated_by_email")


def _author_columns() -> list[Column]:
    return [Column(name, String) for name in AUTHOR_COLUMNS]


organizations = Table(
    "organizations",
    metadata,
    Column("id", Integer, primary_key=True),
    Column("name", String, nullable=False),
    Column("website", String),
    Column("industry", String),
    Column("notes", Text),
    Column("created_at", String, nullable=False),
    *_author_columns(),
)

contacts = Table(
    "contacts",
    metadata,
    Column("id", Integer, primary_key=True),
    Column("organization_id", Integer, ForeignKey("organizations.id"), nullable=False),
    Column("first_name", String, nullable=False),
    Column("last_name", String, nullable=False),
    Column("email", String),
    Column("phone", String),
    Column("job_title", String),
    Column("status", String, nullable=False),
    Column("created_at", String, nullable=False),
    *_author_columns(),
)

deals = Table(
    "deals",
    metadata,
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
    *_author_columns(),
)

activities = Table(
    "activities",
    metadata,
    Column("id", Integer, primary_key=True),
    Column("type", String, nullable=False),
    Column("contact_id", Integer, ForeignKey("contacts.id")),
    Column("deal_id", Integer, ForeignKey("deals.id")),
    Column("description", Text, nullable=False),
    Column("occurred_at", String, nullable=False),
    Column("follow_up_date", String),
    Column("done", Boolean, nullable=False, default=False),
    *_author_columns(),
)


def _fold_case_like_postgres(dbapi_connection, _record) -> None:
    """SQLite's own lower() only folds ASCII; Python's matches Postgres for accented names too."""
    dbapi_connection.create_function(
        "lower", 1, lambda text: None if text is None else text.lower(), deterministic=True
    )


def make_engine(settings: Settings) -> Engine:
    if settings.is_sqlite:
        engine = create_engine(settings.database_url)
        Path(str(engine.url.database)).parent.mkdir(parents=True, exist_ok=True)
        event.listen(engine, "connect", _fold_case_like_postgres)
        return engine
    # Supabase's pooler runs in transaction mode, which breaks psycopg's automatic prepared statements.
    return create_engine(
        settings.database_url, connect_args={"prepare_threshold": None}, pool_pre_ping=True
    )


def insert_id(conn: Connection, statement: Insert) -> int:
    """Runs an insert and returns the new row's id."""
    key = conn.execute(statement).inserted_primary_key
    if key is None:
        raise RuntimeError("The insert did not return a primary key")
    return key[0]
