"""Where the data lives and how sign-in is checked, read from the environment.

The app never reads `.env` itself: the npm scripts pass it in with `uv run --env-file`.
"""

import os
from dataclasses import dataclass
from pathlib import Path


class SettingsError(RuntimeError):
    """The environment is missing something or holds a combination that is unsafe."""


@dataclass(frozen=True)
class Settings:
    database_url: str
    supabase_url: str | None
    # Only the browser tests set this: the key that signs their stand-in's tokens.
    test_auth_key: str | None

    @property
    def is_sqlite(self) -> bool:
        return self.database_url.startswith("sqlite")


def sqlite_url(path: str | os.PathLike) -> str:
    return f"sqlite:///{Path(path).as_posix()}"


def _postgres_url(url: str) -> str:
    """Supabase hands out `postgresql://`; SQLAlchemy needs to be told to use psycopg 3."""
    for prefix in ("postgresql://", "postgres://"):
        if url.startswith(prefix):
            return "postgresql+psycopg://" + url.removeprefix(prefix)
    return url


def _database_url(sqlite_path: str | os.PathLike | None) -> str:
    if sqlite_path is not None:
        return sqlite_url(sqlite_path)
    if os.environ.get("ACCOUNTABLE_DB"):
        return sqlite_url(os.environ["ACCOUNTABLE_DB"])
    if os.environ.get("DATABASE_URL"):
        return _postgres_url(os.environ["DATABASE_URL"])
    raise SettingsError(
        "DATABASE_URL is not set. Copy .env.example to .env and fill in the Supabase settings."
    )


def _check_test_auth_is_alone(test_auth_key: str | None) -> None:
    if test_auth_key and (os.environ.get("SUPABASE_URL") or os.environ.get("DATABASE_URL")):
        raise SettingsError(
            "ACCOUNTABLE_TEST_AUTH is on while SUPABASE_URL or DATABASE_URL is set. "
            "The test sign-in must never run next to real settings."
        )


def _check_e2e_reset_is_alone() -> None:
    if os.environ.get("ACCOUNTABLE_E2E") and (
        os.environ.get("SUPABASE_URL") or os.environ.get("DATABASE_URL")
    ):
        raise SettingsError(
            "ACCOUNTABLE_E2E is on while SUPABASE_URL or DATABASE_URL is set. "
            "The reset route wipes all data and must never run next to real settings."
        )


def load_settings(sqlite_path: str | os.PathLike | None = None) -> Settings:
    test_auth_key = os.environ.get("ACCOUNTABLE_TEST_AUTH") or None
    _check_test_auth_is_alone(test_auth_key)
    _check_e2e_reset_is_alone()
    return Settings(
        database_url=_database_url(sqlite_path),
        supabase_url=os.environ.get("SUPABASE_URL") or None,
        test_auth_key=test_auth_key,
    )
