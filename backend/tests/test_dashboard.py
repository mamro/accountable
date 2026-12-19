from .conftest import make_contact, make_deal, make_org


def test_dashboard_on_seeded_data(client):
    deals = client.get("/api/deals").json()
    dash = client.get("/api/dashboard").json()
    open_deals = [d for d in deals if d["stage"] not in ("won", "lost")]

    assert dash["open_deal_count"] == len(open_deals) == 19
    assert dash["open_pipeline_value"] == sum(d["value"] for d in open_deals)
    assert dash["open_pipeline_expected"] == round(
        sum(d["value"] * d["probability"] / 100 for d in open_deals)
    )
    assert dash["late_deal_count"] == sum(1 for d in open_deals if d["is_late"])

    won_now = [d for d in deals if d["stage"] == "won" and d["close_date"][:7] == "2026-06"]
    assert dash["won_this_month"] == {
        "count": len(won_now),
        "value": sum(d["value"] for d in won_now),
    }

    months = dash["monthly_won"]
    assert [m["month"] for m in months] == [
        "2025-07",
        "2025-08",
        "2025-09",
        "2025-10",
        "2025-11",
        "2025-12",
        "2026-01",
        "2026-02",
        "2026-03",
        "2026-04",
        "2026-05",
        "2026-06",
    ]
    won = [d for d in deals if d["stage"] == "won"]
    assert sum(m["deals_won"] for m in months) == len(won) == 9
    assert sum(m["revenue_won"] for m in months) == sum(d["value"] for d in won)
    assert any(m["deals_won"] == 0 for m in months)


def test_monthly_zero_filled_and_year_boundary(empty, monkeypatch):
    monkeypatch.setenv("ACCOUNTABLE_TODAY", "2026-01-10")
    org = make_org(empty)
    d = make_deal(empty, org, stage="won", value=500, close="2025-12-20")
    make_deal(empty, org, stage="won", value=700, close="2025-01-31")  # outside the window
    make_deal(empty, org, stage="lost", value=900, close="2025-12-21")  # not won
    months = empty.get("/api/dashboard").json()["monthly_won"]
    assert (
        len(months) == 12 and months[0]["month"] == "2025-02" and months[-1]["month"] == "2026-01"
    )
    assert months[-2] == {"month": "2025-12", "deals_won": 1, "revenue_won": 500}
    assert sum(m["deals_won"] for m in months) == 1
    assert d["id"]


def test_funnel_is_cumulative_and_leaves_lost_out(empty):
    org = make_org(empty)
    make_deal(empty, org, stage="new", value=100)
    make_deal(empty, org, stage="qualified", value=200)
    make_deal(empty, org, stage="proposal", value=400)
    make_deal(empty, org, stage="negotiation", value=800)
    make_deal(empty, org, stage="won", value=1600)
    make_deal(empty, org, stage="lost", value=3200)
    funnel = {f["stage"]: f for f in empty.get("/api/dashboard").json()["funnel"]}
    assert [funnel[s]["value"] for s in ("new", "qualified", "proposal", "negotiation", "won")] == [
        3100,
        3000,
        2800,
        2400,
        1600,
    ]
    assert [
        funnel[s]["deal_count"] for s in ("new", "qualified", "proposal", "negotiation", "won")
    ] == [5, 4, 3, 2, 1]
    assert funnel["new"]["percent_of_new"] == 100
    assert funnel["won"]["percent_of_new"] == round(1600 / 3100 * 100, 1)


def test_pipeline_by_stage(empty):
    org = make_org(empty)
    make_deal(empty, org, stage="proposal", value=1000)
    make_deal(empty, org, stage="proposal", value=500, probability=10)
    by = {s["stage"]: s for s in empty.get("/api/dashboard").json()["pipeline_by_stage"]}
    assert list(by) == ["new", "qualified", "proposal", "negotiation"]
    assert by["proposal"] == {
        "stage": "proposal",
        "value": 1500,
        "expected": 550,
        "deal_count": 2,
    }


def test_follow_up_selection_and_order(empty):
    org = make_org(empty)
    ann = make_contact(empty, org)

    def follow(text, date, done=False):
        return empty.post(
            "/api/activities",
            json={
                "type": "call",
                "description": text,
                "contact_id": ann,
                "follow_up_date": date,
                "done": done,
            },
        ).json()

    follow("upcoming far", "2026-06-29")  # day 14: included
    follow("too far", "2026-06-30")  # day 15: excluded
    follow("today", "2026-06-15")
    follow("overdue recent", "2026-06-13")
    follow("overdue old", "2026-06-01")
    follow("done overdue", "2026-06-02", done=True)
    follow("soon", "2026-06-16")
    items = empty.get("/api/dashboard").json()["follow_ups"]
    assert [i["description"] for i in items] == [
        "overdue old",
        "overdue recent",
        "today",
        "soon",
        "upcoming far",
    ]
    assert [i["overdue"] for i in items] == [True, True, False, False, False]
    assert items[0]["days_overdue"] == 14 and items[1]["days_overdue"] == 2


def test_marking_follow_up_done_removes_it_and_won_changes_figures(empty):
    org = make_org(empty)
    ann = make_contact(empty, org)
    a = empty.post(
        "/api/activities",
        json={
            "type": "note",
            "description": "x",
            "contact_id": ann,
            "follow_up_date": "2026-06-16",
        },
    ).json()
    deal = make_deal(empty, org, stage="negotiation", value=1000)
    dash = empty.get("/api/dashboard").json()
    assert len(dash["follow_ups"]) == 1 and dash["open_pipeline_value"] == 1000
    empty.patch(f"/api/activities/{a['id']}", json={"done": True})
    empty.patch(f"/api/deals/{deal['id']}", json={"stage": "won"})
    dash = empty.get("/api/dashboard").json()
    assert dash["follow_ups"] == [] and dash["open_pipeline_value"] == 0
    assert dash["won_this_month"] == {"count": 1, "value": 1000}


def test_recent_activity_latest_ten_newest_first(client):
    recent = client.get("/api/dashboard").json()["recent_activity"]
    assert len(recent) == 10
    stamps = [r["occurred_at"] for r in recent]
    assert stamps == sorted(stamps, reverse=True)
