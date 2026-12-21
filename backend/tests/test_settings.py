import pytest

from backend.app.main import create_app
from backend.app.settings import SettingsError, load_settings


def test_the_test_database_wins_over_the_real_one(monkeypatch, tmp_path):
    monkeypatch.setenv("ACCOUNTABLE_DB", str(tmp_path / "t.db"))
    monkeypatch.setenv("DATABASE_URL", "postgresql://user:pw@host/db")
    assert load_settings().is_sqlite


def test_supabases_address_is_pointed_at_the_psycopg_driver(monkeypatch):
    monkeypatch.setenv("DATABASE_URL", "postgresql://user:pw@host:6543/postgres")
    settings = load_settings()
    assert settings.database_url == "postgresql+psycopg://user:pw@host:6543/postgres"
    assert not settings.is_sqlite


def test_no_settings_at_all_says_which_one_is_missing():
    with pytest.raises(SettingsError, match="DATABASE_URL"):
        load_settings()


@pytest.mark.parametrize("name", ["SUPABASE_URL", "DATABASE_URL"])
def test_the_test_sign_in_refuses_to_start_next_to_real_settings(monkeypatch, tmp_path, name):
    monkeypatch.setenv("ACCOUNTABLE_TEST_AUTH", "1")
    monkeypatch.setenv(name, "https://example.invalid")
    with pytest.raises(SettingsError, match="ACCOUNTABLE_TEST_AUTH"):
        create_app(tmp_path / "t.db")


@pytest.mark.parametrize("name", ["SUPABASE_URL", "DATABASE_URL"])
def test_the_e2e_reset_refuses_to_start_next_to_real_settings(monkeypatch, tmp_path, name):
    monkeypatch.setenv("ACCOUNTABLE_E2E", "1")
    monkeypatch.setenv(name, "https://example.invalid")
    with pytest.raises(SettingsError, match="ACCOUNTABLE_E2E"):
        create_app(tmp_path / "t.db")


def test_the_test_sign_in_is_fine_without_real_settings(monkeypatch, tmp_path):
    monkeypatch.setenv("ACCOUNTABLE_TEST_AUTH", "1")
    assert load_settings(tmp_path / "t.db").test_auth_key
