from .conftest import make_contact, make_deal, make_org


def fields(r):
    assert r.status_code == 422
    return r.json()["errors"]


def test_organization_validation(empty):
    assert fields(empty.post("/api/organizations", json={"name": "  "})) == {
        "name": "Enter a name."
    }
    assert "website" in fields(
        empty.post("/api/organizations", json={"name": "A", "website": "not a url"})
    )
    assert fields(empty.post("/api/organizations", json={})) == {"name": "This field is required."}
    ok = empty.post("/api/organizations", json={"name": "Acme", "website": "acme.com"})
    assert ok.status_code == 201


def test_organization_name_unique_case_insensitive(empty):
    make_org(empty, "Acme")
    r = empty.post("/api/organizations", json={"name": "ACME"})
    assert r.status_code == 422 and "already exists" in r.json()["detail"]
    other = make_org(empty, "Other")
    assert empty.patch(f"/api/organizations/{other}", json={"name": "acme"}).status_code == 422
    assert empty.patch(f"/api/organizations/{other}", json={"name": "Other"}).status_code == 200


def test_contact_validation(empty):
    org = make_org(empty)
    body = {"organization_id": org, "first_name": "A", "last_name": "B"}
    assert "email" in fields(empty.post("/api/contacts", json={**body, "email": "nope"}))
    assert "first_name" in fields(empty.post("/api/contacts", json={**body, "first_name": ""}))
    assert "status" in fields(empty.post("/api/contacts", json={**body, "status": "vip"}))
    assert empty.post("/api/contacts", json={**body, "organization_id": 999}).status_code == 422
    created = empty.post("/api/contacts", json=body).json()
    assert created["status"] == "lead"


def test_deal_validation(empty):
    org = make_org(empty)
    body = {"name": "D", "organization_id": org, "value": 5, "close_date": "2026-07-01"}
    assert (
        fields(empty.post("/api/deals", json={**body, "value": -1}))["value"]
        == "Enter a value of 0 or more."
    )
    assert "probability" in fields(empty.post("/api/deals", json={**body, "probability": 101}))
    assert "close_date" in fields(
        empty.post("/api/deals", json={**body, "close_date": "2026-02-30"})
    )
    assert "stage" in fields(empty.post("/api/deals", json={**body, "stage": "maybe"}))
    assert "name" in fields(empty.post("/api/deals", json={**body, "name": " "}))


def test_activity_validation(empty):
    org = make_org(empty)
    ann = make_contact(empty, org)
    assert (
        empty.post("/api/activities", json={"type": "note", "description": "x"}).status_code == 422
    )
    assert "type" in fields(
        empty.post(
            "/api/activities",
            json={"type": "stage_change", "description": "x", "contact_id": ann},
        )
    )
    assert "description" in fields(
        empty.post(
            "/api/activities",
            json={"type": "note", "description": "", "contact_id": ann},
        )
    )
    assert "follow_up_date" in fields(
        empty.post(
            "/api/activities",
            json={
                "type": "note",
                "description": "x",
                "contact_id": ann,
                "follow_up_date": "tomorrow",
            },
        )
    )


def test_not_found_and_message_shape(empty):
    r = empty.get("/api/deals/999")
    assert r.status_code == 404 and "detail" in r.json()
    assert empty.get("/api/organizations/999").status_code == 404
    assert empty.get("/api/contacts/999").status_code == 404


def test_activity_from_deal_fills_main_contact(empty):
    org = make_org(empty)
    ann = make_contact(empty, org)
    deal = make_deal(empty, org, contact_id=ann)
    a = empty.post(
        "/api/activities",
        json={"type": "call", "description": "x", "deal_id": deal["id"]},
    ).json()
    assert a["contact_id"] == ann
    timeline = empty.get(f"/api/contacts/{ann}").json()["timeline"]
    assert [t["id"] for t in timeline] == [a["id"]]


def test_follow_up_done_cleared_without_date(empty):
    org = make_org(empty)
    ann = make_contact(empty, org)
    a = empty.post(
        "/api/activities",
        json={"type": "note", "description": "x", "contact_id": ann, "done": True},
    ).json()
    assert a["done"] is False
    b = empty.post(
        "/api/activities",
        json={
            "type": "note",
            "description": "x",
            "contact_id": ann,
            "follow_up_date": "2026-06-20",
        },
    ).json()
    done = empty.patch(f"/api/activities/{b['id']}", json={"done": True}).json()
    assert done["done"] is True


def test_timeline_newest_first_with_stage_changes_on_contact(empty):
    org = make_org(empty)
    ann = make_contact(empty, org)
    deal = make_deal(empty, org, contact_id=ann)
    empty.post(
        "/api/activities",
        json={
            "type": "note",
            "description": "old",
            "contact_id": ann,
            "occurred_at": "2026-05-01T10:00:00Z",
        },
    )
    empty.patch(f"/api/deals/{deal['id']}", json={"stage": "qualified"})
    timeline = empty.get(f"/api/contacts/{ann}").json()["timeline"]
    assert [t["type"] for t in timeline] == ["stage_change", "note"]
    assert timeline[0]["deal_name"] == "Deal"


def test_edit_refuses_null_for_required_fields(empty):
    org = make_org(empty)
    contact = make_contact(empty, org)
    deal = make_deal(empty, org)["id"]
    note = empty.post(
        "/api/activities",
        json={"type": "note", "contact_id": contact, "description": "Hi"},
    ).json()["id"]
    cases = [
        (f"/api/contacts/{contact}", ["organization_id", "status"]),
        (
            f"/api/deals/{deal}",
            ["organization_id", "stage", "value", "probability", "close_date", "name"],
        ),
        (f"/api/activities/{note}", ["type", "done", "description"]),
    ]
    for path, names in cases:
        for name in names:
            r = empty.patch(path, json={name: None})
            assert r.status_code == 422, (path, name, r.status_code)
            assert name in r.json()["errors"], (path, name, r.json())
    # Fields that may be empty still accept null.
    assert empty.patch(f"/api/deals/{deal}", json={"contact_id": None}).status_code == 200
    assert empty.patch(f"/api/activities/{note}", json={"follow_up_date": None}).status_code == 200
