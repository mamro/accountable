import pytest
from fastapi.testclient import TestClient

from backend.app.main import create_app

TODAY = "2026-06-15"


@pytest.fixture(autouse=True)
def fixed_today(monkeypatch):
    monkeypatch.setenv("ACCOUNTABLE_TODAY", TODAY)


@pytest.fixture
def db_path(tmp_path):
    return tmp_path / "test.db"


@pytest.fixture
def client(db_path):
    with TestClient(create_app(db_path)) as c:
        yield c


@pytest.fixture
def empty(tmp_path, monkeypatch):
    """An app with no sample data: tables only, so each test builds exactly what it needs."""
    from backend.app import main

    monkeypatch.setattr(main, "load_seed", lambda conn, today: None)
    with TestClient(create_app(tmp_path / "empty.db")) as c:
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
