import pytest
from fastapi.testclient import TestClient

from backend.app.main import create_app
from backend.app.seed import reset_database

from . import tokens

TODAY = "2026-06-15"


@pytest.fixture(autouse=True)
def fixed_today(monkeypatch):
    monkeypatch.setenv("ACCOUNTABLE_TODAY", TODAY)


@pytest.fixture
def db_path(tmp_path):
    return tmp_path / "test.db"


@pytest.fixture(autouse=True)
def no_real_settings(monkeypatch):
    """A shell that has the real Supabase settings must not change any test."""
    for name in ("ACCOUNTABLE_DB", "DATABASE_URL", "SUPABASE_URL", "SUPABASE_PUBLISHABLE_KEY"):
        monkeypatch.setenv(name, "")


@pytest.fixture
def test_auth(monkeypatch):
    """Switches on the test sign-in, the way the browser tests' server does."""
    monkeypatch.setenv("ACCOUNTABLE_TEST_AUTH", tokens.TEST_KEY)


def signed_in(app, email: str = "tester@example.com") -> TestClient:
    return TestClient(app, headers={"Authorization": f"Bearer {tokens.valid(email)}"})


@pytest.fixture
def app(test_auth, db_path):
    """The app with the sample data loaded, which the app never does by itself."""
    app = create_app(db_path)
    reset_database(app.state.engine)
    return app


@pytest.fixture
def client(app):
    with signed_in(app) as c:
        yield c


@pytest.fixture
def empty(test_auth, tmp_path):
    """An app with no sample data: tables only, so each test builds exactly what it needs."""
    with signed_in(create_app(tmp_path / "empty.db")) as c:
        yield c


def make_org(c, name="Acme"):
    r = c.post("/api/organizations", json={"name": name})
    assert r.status_code == 201, r.text
    return r.json()["id"]


def make_contact(c, org_id, first="Ann", last="Lee", **extra):
    r = c.post(
        "/api/contacts",
        json={
            "organization_id": org_id,
            "first_name": first,
            "last_name": last,
            **extra,
        },
    )
    assert r.status_code == 201, r.text
    return r.json()["id"]


def make_deal(c, org_id, name="Deal", stage="new", value=1000, close="2026-07-01", **extra):
    r = c.post(
        "/api/deals",
        json={
            "name": name,
            "organization_id": org_id,
            "stage": stage,
            "value": value,
            "close_date": close,
            **extra,
        },
    )
    assert r.status_code == 201, r.text
    return r.json()


def stage_ids(c, stage):
    deals = [d for d in c.get("/api/deals").json() if d["stage"] == stage]
    return [d["id"] for d in sorted(deals, key=lambda d: d["position"])]
