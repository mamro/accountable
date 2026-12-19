from sqlalchemy import func, select

from backend.app import db

from .conftest import make_contact, make_deal, make_org


def counts(client):
    return {
        "orgs": len(client.get("/api/organizations").json()),
        "contacts": len(client.get("/api/contacts").json()),
        "deals": len(client.get("/api/deals").json()),
    }


def activity_total(client):
    with client.app.state.engine.connect() as conn:
        return conn.execute(select(func.count()).select_from(db.activities)).scalar_one()


def log(c, **body):
    r = c.post("/api/activities", json={"type": "note", "description": "x", **body})
    assert r.status_code == 201, r.text
    return r.json()


def build(c):
    org = make_org(c)
    ann = make_contact(c, org, "Ann", "Lee")
    bob = make_contact(c, org, "Bob", "Ray")
    d1 = make_deal(c, org, "D1", contact_id=ann)["id"]
    d2 = make_deal(c, org, "D2", stage="qualified")["id"]
    log(c, contact_id=ann)  # contact only
    log(c, contact_id=bob)
    log(c, deal_id=d1)  # deal with main contact Ann: also on Ann
    log(c, deal_id=d2)
    c.patch(f"/api/deals/{d1}", json={"stage": "proposal"})  # stage change entry on d1
    return org, ann, bob, d1, d2


def test_deal_delete_preview_equals_actual(empty):
    org, ann, bob, d1, d2 = build(empty)
    before = activity_total(empty)
    preview = empty.get(f"/api/deals/{d1}/delete-preview").json()
    assert preview == {"deals": 1, "activities": 2}
    assert empty.delete(f"/api/deals/{d1}").status_code == 204
    assert before - activity_total(empty) == preview["activities"]
    assert counts(empty)["deals"] == 1 and counts(empty)["contacts"] == 2


def test_contact_delete_rules(empty):
    org, ann, bob, d1, d2 = build(empty)
    preview = empty.get(f"/api/contacts/{ann}/delete-preview").json()
    assert preview == {"activities": 1, "unlink_activities": 1, "unlink_deals": 1}
    before = activity_total(empty)
    assert empty.delete(f"/api/contacts/{ann}").status_code == 204
    assert before - activity_total(empty) == preview["activities"]
    deal = empty.get(f"/api/deals/{d1}").json()
    assert deal["contact_id"] is None
    assert any(a["type"] == "note" and a["contact_id"] is None for a in deal["timeline"])
    assert counts(empty)["deals"] == 2


def test_organization_delete_cascades_and_preview_matches(empty):
    org, ann, bob, d1, d2 = build(empty)
    other = make_org(empty, "Other")
    keep = make_contact(empty, other)
    log(empty, contact_id=keep)
    preview = empty.get(f"/api/organizations/{org}/delete-preview").json()
    assert preview == {"contacts": 2, "deals": 2, "activities": 5}
    before = activity_total(empty)
    assert empty.delete(f"/api/organizations/{org}").status_code == 204
    assert before - activity_total(empty) == preview["activities"]
    assert counts(empty) == {"orgs": 1, "contacts": 1, "deals": 0}
    assert activity_total(empty) == 1


def test_activity_delete_removes_only_itself(empty):
    org, ann, bob, d1, d2 = build(empty)
    a = log(empty, contact_id=bob)
    before = activity_total(empty)
    assert empty.delete(f"/api/activities/{a['id']}").status_code == 204
    assert activity_total(empty) == before - 1


def test_stage_change_entries_cannot_be_edited_or_deleted(empty):
    org, ann, bob, d1, d2 = build(empty)
    entry = next(
        a for a in empty.get(f"/api/deals/{d1}").json()["timeline"] if a["type"] == "stage_change"
    )
    assert (
        empty.patch(f"/api/activities/{entry['id']}", json={"description": "x"}).status_code == 409
    )
    assert empty.delete(f"/api/activities/{entry['id']}").status_code == 409


def test_deleting_deal_renumbers_column(empty):
    org = make_org(empty)
    ids = [make_deal(empty, org, n)["id"] for n in "ABC"]
    empty.delete(f"/api/deals/{ids[0]}")
    assert [
        d["position"] for d in sorted(empty.get("/api/deals").json(), key=lambda d: d["position"])
    ] == [0, 1]


def test_contact_move_refused_when_main_contact(empty):
    a, b = make_org(empty, "A"), make_org(empty, "B")
    ann = make_contact(empty, a)
    make_deal(empty, a, contact_id=ann)
    r = empty.patch(f"/api/contacts/{ann}", json={"organization_id": b})
    assert r.status_code == 409 and "1 deal" in r.json()["detail"]
    assert empty.get(f"/api/contacts/{ann}").json()["organization_id"] == a


def test_contact_move_allowed_when_not_main_contact(empty):
    a, b = make_org(empty, "A"), make_org(empty, "B")
    ann = make_contact(empty, a)
    r = empty.patch(f"/api/contacts/{ann}", json={"organization_id": b})
    assert r.status_code == 200 and r.json()["organization_id"] == b
