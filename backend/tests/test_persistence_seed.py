from datetime import date, timedelta

from fastapi.testclient import TestClient

from backend.app.main import create_app
from backend.app.seed import reset_database

from .conftest import TODAY


def test_data_survives_app_recreation(db_path):
    with TestClient(create_app(db_path)) as c:
        org = c.post("/api/organizations", json={"name": "Persistent Co"}).json()["id"]
        c.post(
            "/api/deals",
            json={
                "name": "Kept",
                "organization_id": org,
                "value": 10,
                "close_date": "2026-08-01",
            },
        )
        n_orgs = len(c.get("/api/organizations").json())
    with TestClient(create_app(db_path)) as again:
        orgs = again.get("/api/organizations").json()
        assert len(orgs) == n_orgs
        assert any(o["name"] == "Persistent Co" for o in orgs)
        assert any(d["name"] == "Kept" for d in again.get("/api/deals").json())


def test_sample_data_loads_only_for_a_new_database(db_path):
    with TestClient(create_app(db_path)) as c:
        first = len(c.get("/api/deals").json())
        for d in c.get("/api/deals").json():
            c.delete(f"/api/deals/{d['id']}")
    with TestClient(create_app(db_path)) as again:
        assert first == 32
        assert again.get("/api/deals").json() == []


def test_reset_brings_back_sample_data(db_path):
    with TestClient(create_app(db_path)) as c:
        c.delete(f"/api/organizations/{c.get('/api/organizations').json()[0]['id']}")
    reset_database(db_path, date.fromisoformat(TODAY))
    with TestClient(create_app(db_path)) as c:
        assert len(c.get("/api/organizations").json()) == 10


def test_seed_counts_and_spread(client):
    orgs = client.get("/api/organizations").json()
    contacts = client.get("/api/contacts").json()
    deals = client.get("/api/deals").json()
    assert len(orgs) == 10
    assert len({o["industry"] for o in orgs}) >= 6
    assert all(o["contact_count"] >= 2 for o in orgs)
    assert len(contacts) == 28
    by_status = {
        s: sum(1 for c in contacts if c["status"] == s) for s in ("lead", "qualified", "customer")
    }
    assert by_status == {"lead": 10, "qualified": 8, "customer": 10}
    assert len(deals) == 32
    by_stage = {}
    for d in deals:
        by_stage[d["stage"]] = by_stage.get(d["stage"], 0) + 1
    assert by_stage == {
        "new": 5,
        "qualified": 5,
        "proposal": 5,
        "negotiation": 4,
        "won": 9,
        "lost": 4,
    }
    assert 4 <= sum(1 for d in deals if d["is_late"]) <= 5
    assert min(d["value"] for d in deals) <= 5000 and max(d["value"] for d in deals) >= 150000


def test_seed_dates_and_activities(client):
    today = date.fromisoformat(TODAY)
    deals = client.get("/api/deals").json()
    won = [d for d in deals if d["stage"] == "won"]
    assert sum(1 for d in won if d["close_date"][:7] == TODAY[:7]) >= 2
    assert all(date.fromisoformat(d["close_date"]) <= today for d in won)
    assert all(today - timedelta(days=365) < date.fromisoformat(d["close_date"]) for d in won)
    lost = [d for d in deals if d["stage"] == "lost"]
    assert all(today - date.fromisoformat(d["close_date"]) <= timedelta(days=180) for d in lost)
    open_deals = [d for d in deals if d["stage"] not in ("won", "lost")]
    late = [d for d in open_deals if d["is_late"]]
    assert all(3 <= (today - date.fromisoformat(d["close_date"])).days <= 40 for d in late)
    ahead = [d for d in open_deals if not d["is_late"]]
    assert all(21 <= (date.fromisoformat(d["close_date"]) - today).days <= 155 for d in ahead)
    hand = [
        d
        for d in open_deals
        if d["probability"]
        != {"new": 10, "qualified": 25, "proposal": 50, "negotiation": 75}[d["stage"]]
    ]
    assert 3 <= len(hand) <= 4

    dash = client.get("/api/dashboard").json()
    overdue = [f for f in dash["follow_ups"] if f["overdue"]]
    assert len(overdue) >= 4


def test_seed_positions_not_alphabetical(client):
    deals = client.get("/api/deals").json()
    for stage in ("new", "qualified", "proposal"):
        ordered = [
            d["name"]
            for d in sorted((d for d in deals if d["stage"] == stage), key=lambda d: d["position"])
        ]
        assert ordered != sorted(ordered)
        assert [
            d["position"]
            for d in sorted((d for d in deals if d["stage"] == stage), key=lambda d: d["position"])
        ] == list(range(len(ordered)))
