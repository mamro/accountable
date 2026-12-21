"""The database migrations, run every time the app starts.

Each module `NNNN_name.py` in this folder has an `upgrade(conn)` function. A table called
`schema_migrations` records which have run, so a second run changes nothing. Each migration
runs in its own transaction.
"""

import importlib
import pkgutil
from datetime import datetime, timezone

from sqlalchemy import Column, MetaData, String, Table, insert, select
from sqlalchemy.engine import Connection, Engine

_log = MetaData()
schema_migrations = Table(
    "schema_migrations",
    _log,
    Column("name", String, primary_key=True),
    Column("applied_at", String, nullable=False),
)


def _names() -> list[str]:
    return sorted(m.name for m in pkgutil.iter_modules(__path__) if m.name[:4].isdigit())


def _applied(conn: Connection) -> set[str]:
    return {row[0] for row in conn.execute(select(schema_migrations.c.name))}


def run(engine: Engine) -> list[str]:
    """Applies every migration that hasn't run yet and returns their names."""
    _log.create_all(engine)
    with engine.connect() as conn:
        done = _applied(conn)
    ran = []
    for name in _names():
        if name in done:
            continue
        module = importlib.import_module(f"{__name__}.{name}")
        with engine.begin() as conn:
            module.upgrade(conn)
            conn.execute(
                insert(schema_migrations).values(
                    name=name, applied_at=datetime.now(timezone.utc).isoformat()
                )
            )
        ran.append(name)
    return ran
