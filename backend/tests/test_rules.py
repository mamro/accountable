from datetime import date

from backend.app.rules import is_late

from .conftest import TODAY, make_deal, make_org, make_contact, stage_ids


def test_stage_defaults_come_from_meta(client):
    stages = {s["id"]: s["probability"] for s in client.get("/api/meta").json()["stages"]}
    assert stages == {
        "new": 10,
        "qualified": 25,
        "proposal": 50,
        "negotiation": 75,
        "won": 100,
        "lost": 0,
    }


def test_new_deal_takes_stage_default_probability(empty):
    org = make_org(empty)
    assert make_deal(empty, org, stage="proposal")["probability"] == 50


def test_hand_set_probability_is_kept_without_stage_change(empty):
    org = make_org(empty)
    deal = make_deal(empty, org)
    r = empty.patch(f"/api/deals/{deal['id']}", json={"probability": 33, "name": "Renamed"})
    assert r.json()["probability"] == 33
    again = empty.patch(f"/api/deals/{deal['id']}", json={"value": 5000})
    assert again.json()["probability"] == 33


def test_stage_change_resets_probability_and_logs_entry(empty):
    org = make_org(empty)
    deal = make_deal(empty, org, probability=33)
    r = empty.patch(f"/api/deals/{deal['id']}", json={"stage": "proposal"}).json()
    assert r["probability"] == 50
    assert [a["description"] for a in r["timeline"]] == ["Moved from New to Proposal"]
    assert r["timeline"][0]["type"] == "stage_change"


def test_hand_set_probability_wins_alongside_stage_change(empty):
    org = make_org(empty)
    deal = make_deal(empty, org)
    r = empty.patch(
        f"/api/deals/{deal['id']}", json={"stage": "negotiation", "probability": 60}
    ).json()
    assert r["stage"] == "negotiation" and r["probability"] == 60


def test_won_and_lost_set_close_date_to_today(empty):
    org = make_org(empty)
    for stage, prob in (("won", 100), ("lost", 0)):
        deal = make_deal(empty, org, close="2026-09-01")
        r = empty.patch(f"/api/deals/{deal['id']}", json={"stage": stage}).json()
        assert r["close_date"] == TODAY and r["probability"] == prob


def test_hand_set_close_date_wins_on_won(empty):
    org = make_org(empty)
    deal = make_deal(empty, org, close="2026-09-01")
    r = empty.patch(
        f"/api/deals/{deal['id']}", json={"stage": "won", "close_date": "2026-06-01"}
    ).json()
    assert r["close_date"] == "2026-06-01"


def test_reopening_keeps_close_date_and_shows_late(empty):
    org = make_org(empty)
    deal = make_deal(empty, org, close="2026-09-01")
    empty.patch(f"/api/deals/{deal['id']}", json={"stage": "won"})
    r = empty.patch(f"/api/deals/{deal['id']}", json={"stage": "qualified"}).json()
    assert r["close_date"] == TODAY and r["probability"] == 25 and r["is_late"] is False
    r = empty.patch(f"/api/deals/{deal['id']}", json={"close_date": "2026-06-10"}).json()
    assert r["is_late"] is True


def test_within_column_move_changes_nothing_but_position(empty):
    org = make_org(empty)
    a = make_deal(empty, org, "A", probability=40)
    b = make_deal(empty, org, "B")
    c = make_deal(empty, org, "C")
    changed = empty.post(f"/api/deals/{c['id']}/move", json={"stage": "new", "index": 0}).json()
    assert {d["id"] for d in changed} == {a["id"], b["id"], c["id"]}
    assert stage_ids(empty, "new") == [c["id"], a["id"], b["id"]]
    detail = empty.get(f"/api/deals/{a['id']}").json()
    assert detail["probability"] == 40 and detail["timeline"] == []


def test_move_across_stages_places_and_renumbers(empty):
    org = make_org(empty)
    a, b = make_deal(empty, org, "A"), make_deal(empty, org, "B")
    x, y = (
        make_deal(empty, org, "X", stage="qualified"),
        make_deal(empty, org, "Y", stage="qualified"),
    )
    r = empty.post(f"/api/deals/{a['id']}/move", json={"stage": "qualified", "index": 1})
    assert r.status_code == 200
    assert stage_ids(empty, "qualified") == [x["id"], a["id"], y["id"]]
    assert stage_ids(empty, "new") == [b["id"]]
    positions = {d["id"]: d["position"] for d in empty.get("/api/deals").json()}
    assert [positions[i] for i in stage_ids(empty, "qualified")] == [0, 1, 2]
    assert positions[b["id"]] == 0
    moved = empty.get(f"/api/deals/{a['id']}").json()
    assert moved["probability"] == 25 and len(moved["timeline"]) == 1


def test_move_with_huge_index_goes_to_bottom(empty):
    org = make_org(empty)
    a, b = make_deal(empty, org, "A"), make_deal(empty, org, "B")
    empty.post(f"/api/deals/{a['id']}/move", json={"stage": "new", "index": 99})
    assert stage_ids(empty, "new") == [b["id"], a["id"]]


def test_move_to_won_sets_close_date_today(empty):
    org = make_org(empty)
    d = make_deal(empty, org, close="2026-12-01")
    empty.post(f"/api/deals/{d['id']}/move", json={"stage": "won", "index": 0})
    assert empty.get(f"/api/deals/{d['id']}").json()["close_date"] == TODAY


def test_new_deal_goes_to_bottom_or_requested_position(empty):
    org = make_org(empty)
    a = make_deal(empty, org, "A")
    b = make_deal(empty, org, "B")
    top = make_deal(empty, org, "Top", position=0)
    assert stage_ids(empty, "new") == [top["id"], a["id"], b["id"]]


def test_late_boundary():
    today = date(2026, 6, 15)
    assert is_late("new", "2026-06-14", today) is True
    assert is_late("new", "2026-06-15", today) is False
    assert is_late("negotiation", "2026-06-16", today) is False
    assert is_late("won", "2026-01-01", today) is False
    assert is_late("lost", "2026-01-01", today) is False


def test_late_flag_in_api(empty):
    org = make_org(empty)
    yesterday = make_deal(empty, org, close="2026-06-14")
    today_deal = make_deal(empty, org, close=TODAY)
    assert yesterday["is_late"] is True and today_deal["is_late"] is False


def test_expected_revenue(empty):
    org = make_org(empty)
    d = make_deal(empty, org, stage="qualified", value=1001)
    assert d["expected_revenue"] == 250.25


def test_deal_contact_must_belong_to_same_organization(empty):
    a, b = make_org(empty, "A"), make_org(empty, "B")
    c = make_contact(empty, b)
    r = empty.post(
        "/api/deals",
        json={
            "name": "X",
            "organization_id": a,
            "contact_id": c,
            "value": 1,
            "close_date": "2026-07-01",
        },
    )
    assert r.status_code == 422
