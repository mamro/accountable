import sqlite3

from sqlalchemy import create_engine, inspect, select

from backend import migrations
from backend.app.db import AUTHOR_COLUMNS, make_engine
from backend.app.settings import load_settings

TABLES = ("organizations", "contacts", "deals", "activities")


def _engine(path):
    return make_engine(load_settings(path))


def test_an_empty_database_gets_every_table_and_author_column(tmp_path):
    engine = _engine(tmp_path / "new.db")
    ran = migrations.run(engine)
    inspector = inspect(engine)
    assert len(ran) == 2
    for table in TABLES:
        columns = {c["name"] for c in inspector.get_columns(table)}
        assert set(AUTHOR_COLUMNS) <= columns


def test_a_second_run_changes_nothing(tmp_path):
    engine = _engine(tmp_path / "new.db")
    migrations.run(engine)
    assert migrations.run(engine) == []
    with engine.connect() as conn:
        assert len(conn.execute(select(migrations.schema_migrations)).all()) == 2


def test_an_old_database_file_is_brought_up_to_date_and_keeps_its_rows(tmp_path):
    path = tmp_path / "old.db"
    with sqlite3.connect(path) as old:
        old.executescript(
            """
            CREATE TABLE organizations (id INTEGER PRIMARY KEY, name VARCHAR NOT NULL,
                website VARCHAR, industry VARCHAR, notes TEXT, created_at VARCHAR NOT NULL);
            INSERT INTO organizations (name, created_at) VALUES ('Kept Co', '2026-01-01T00:00:00Z');
            """
        )
    engine = create_engine(f"sqlite:///{path.as_posix()}")
    migrations.run(engine)
    inspector = inspect(engine)
    assert {c["name"] for c in inspector.get_columns("organizations")} >= set(AUTHOR_COLUMNS)
    assert "activities" in inspector.get_table_names()
    with engine.connect() as conn:
        assert conn.exec_driver_sql("SELECT name FROM organizations").scalar() == "Kept Co"
