from .conftest import make_contact, make_deal, make_org, signed_in
from .tokens import user_id

ANA = "ana@example.com"
BO = "bo@example.com"
FIELDS = ("created_by_id", "created_by_email", "updated_by_id", "updated_by_email")


def pair(record: dict, kind: str) -> tuple:
    return record[f"{kind}_by_id"], record[f"{kind}_by_email"]


def test_creating_sets_both_pairs_on_every_kind_of_record(app):
    with signed_in(app, ANA) as ana:
        org = make_org(ana)
        contact = make_contact(ana, org)
        deal = make_deal(ana, org)
        note = ana.post(
            "/api/activities", json={"type": "note", "contact_id": contact, "description": "hi"}
        ).json()
        records = [
            ana.get(f"/api/organizations/{org}").json(),
            ana.get(f"/api/contacts/{contact}").json(),
            deal,
            note,
        ]
    for record in records:
        assert pair(record, "created") == (user_id(ANA), ANA)
        assert pair(record, "updated") == (user_id(ANA), ANA)


def test_editing_sets_only_the_updated_pair(app):
    with signed_in(app, ANA) as ana, signed_in(app, BO) as bo:
        org = make_org(ana)
        contact = make_contact(ana, org)
        deal = make_deal(ana, org)["id"]
        edited = [
            bo.patch(f"/api/organizations/{org}", json={"notes": "n"}).json(),
            bo.patch(f"/api/contacts/{contact}", json={"phone": "123"}).json(),
            bo.patch(f"/api/deals/{deal}", json={"value": 5}).json(),
        ]
    for record in edited:
        assert pair(record, "created") == (user_id(ANA), ANA)
        assert pair(record, "updated") == (user_id(BO), BO)


def test_marking_a_follow_up_done_is_an_edit(app):
    with signed_in(app, ANA) as ana, signed_in(app, BO) as bo:
        org = make_org(ana)
        contact = make_contact(ana, org)
        note = ana.post(
            "/api/activities",
            json={
                "type": "call",
                "contact_id": contact,
                "description": "ring",
                "follow_up_date": "2026-07-01",
            },
        ).json()
        done = bo.patch(f"/api/activities/{note['id']}", json={"done": True}).json()
    assert done["done"] is True
    assert pair(done, "created") == (user_id(ANA), ANA)
    assert pair(done, "updated") == (user_id(BO), BO)


def test_a_stage_change_entry_is_added_by_whoever_moved_the_deal(app):
    with signed_in(app, ANA) as ana, signed_in(app, BO) as bo:
        deal = make_deal(ana, make_org(ana))["id"]
        bo.post(f"/api/deals/{deal}/move", json={"stage": "qualified", "index": 0})
        timeline = ana.get(f"/api/deals/{deal}").json()["timeline"]
    entry = next(a for a in timeline if a["type"] == "stage_change")
    assert pair(entry, "created") == (user_id(BO), BO)


def test_a_stage_change_by_edit_is_authored_the_same_way(app):
    with signed_in(app, ANA) as ana, signed_in(app, BO) as bo:
        deal = make_deal(ana, make_org(ana))["id"]
        edited = bo.patch(f"/api/deals/{deal}", json={"stage": "proposal"}).json()
    assert pair(edited, "updated") == (user_id(BO), BO)
    entry = next(a for a in edited["timeline"] if a["type"] == "stage_change")
    assert entry["created_by_email"] == BO


def test_a_move_leaves_deals_that_were_only_renumbered_untouched(app):
    with signed_in(app, ANA) as ana, signed_in(app, BO) as bo:
        org = make_org(ana)
        first = make_deal(ana, org, "First")["id"]
        second = make_deal(ana, org, "Second")["id"]
        moved = bo.post(f"/api/deals/{first}/move", json={"stage": "qualified", "index": 0}).json()
        by_id = {d["id"]: d for d in moved}
        untouched = ana.get(f"/api/deals/{second}").json()
    assert by_id[first]["updated_by_email"] == BO
    assert second in by_id  # its position changed from 1 to 0
    assert untouched["updated_by_email"] == ANA


def test_a_move_within_a_stage_edits_only_the_moved_deal(app):
    with signed_in(app, ANA) as ana, signed_in(app, BO) as bo:
        org = make_org(ana)
        first = make_deal(ana, org, "First")["id"]
        second = make_deal(ana, org, "Second")["id"]
        bo.post(f"/api/deals/{second}/move", json={"stage": "new", "index": 0})
        assert ana.get(f"/api/deals/{second}").json()["updated_by_email"] == BO
        assert ana.get(f"/api/deals/{first}").json()["updated_by_email"] == ANA


def test_sample_records_have_no_author_at_all(client):
    some_of_each = [
        client.get("/api/organizations").json(),
        client.get("/api/contacts").json(),
        client.get("/api/deals").json(),
        client.get("/api/deals/1").json()["timeline"],
        client.get("/api/dashboard").json()["recent_activity"],
    ]
    for records in some_of_each:
        assert records
        assert all(record[field] is None for record in records for field in FIELDS)


def test_lists_and_details_carry_the_author_fields(empty):
    org = make_org(empty)
    contact = make_contact(empty, org)
    deal = make_deal(empty, org)["id"]
    for path in ("/api/organizations", "/api/contacts", "/api/deals"):
        assert set(FIELDS) <= set(empty.get(path).json()[0])
    for path in (f"/api/organizations/{org}", f"/api/contacts/{contact}", f"/api/deals/{deal}"):
        assert set(FIELDS) <= set(empty.get(path).json())
