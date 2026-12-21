"""Adds who added and who last changed each record. Skips columns that are already there."""

from sqlalchemy import inspect, text
from sqlalchemy.engine import Connection

TABLES = ("organizations", "contacts", "deals", "activities")
COLUMNS = ("created_by_id", "created_by_email", "updated_by_id", "updated_by_email")


def upgrade(conn: Connection) -> None:
    inspector = inspect(conn)
    for table in TABLES:
        present = {column["name"] for column in inspector.get_columns(table)}
        for column in COLUMNS:
            if column not in present:
                conn.execute(text(f"ALTER TABLE {table} ADD COLUMN {column} VARCHAR"))
