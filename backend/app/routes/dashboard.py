from datetime import date, timedelta
from typing import Any

from fastapi import APIRouter, Depends
from sqlalchemy.engine import Connection

from .. import clock, queries, rules
from ..db import activities
from .deps import get_conn

router = APIRouter()

FUNNEL_STAGES = ["new", "qualified", "proposal", "negotiation", "won"]


def month_key(d: date) -> str:
    return f"{d.year:04d}-{d.month:02d}"


def last_months(today: date, n: int = 12) -> list[str]:
    keys = []
    y, m = today.year, today.month
    for _ in range(n):
        keys.append(f"{y:04d}-{m:02d}")
        m -= 1
        if m == 0:
            y, m = y - 1, 12
    return list(reversed(keys))


def build_dashboard(conn: Connection, today: date) -> dict:
    all_deals = queries.list_deals(conn, today)
    open_deals = [d for d in all_deals if rules.is_open(d["stage"])]
    won = [d for d in all_deals if d["stage"] == "won"]

    this_month = month_key(today)
    won_now = [d for d in won if d["close_date"][:7] == this_month]

    monthly: dict[str, dict[str, Any]] = {
        k: {"month": k, "deals_won": 0, "revenue_won": 0} for k in last_months(today)
    }
    for d in won:
        bucket = monthly.get(d["close_date"][:7])
        if bucket:
            bucket["deals_won"] += 1
            bucket["revenue_won"] += d["value"]

    funnel: list[dict[str, Any]] = []
    for i, stage in enumerate(FUNNEL_STAGES):
        reached = [
            d
            for d in all_deals
            if d["stage"] in FUNNEL_STAGES and FUNNEL_STAGES.index(d["stage"]) >= i
        ]
        funnel.append(
            {
                "stage": stage,
                "value": sum(d["value"] for d in reached),
                "deal_count": len(reached),
            }
        )
    first = funnel[0]["value"]
    for f in funnel:
        f["percent_of_new"] = round(f["value"] / first * 100, 1) if first else 0

    by_stage = []
    for stage in rules.OPEN_STAGES:
        ds = [d for d in open_deals if d["stage"] == stage]
        by_stage.append(
            {
                "stage": stage,
                "value": sum(d["value"] for d in ds),
                "expected": round(sum(d["expected_revenue"] for d in ds)),
                "deal_count": len(ds),
            }
        )

    recent = [
        queries.activity_dict(r)
        for r in conn.execute(queries.activity_select().order_by(*queries.ACTIVITY_ORDER).limit(10))
    ]

    horizon = (today + timedelta(days=14)).isoformat()
    q = (
        queries.activity_select()
        .where(
            activities.c.follow_up_date.is_not(None),
            activities.c.done.is_(False),
            activities.c.follow_up_date <= horizon,
        )
        .order_by(activities.c.follow_up_date, activities.c.id)
    )
    follow_ups = []
    for r in conn.execute(q):
        item = queries.activity_dict(r)
        days = (today - date.fromisoformat(item["follow_up_date"])).days
        item["overdue"] = days > 0
        item["days_overdue"] = max(days, 0)
        follow_ups.append(item)

    return {
        "open_pipeline_value": sum(d["value"] for d in open_deals),
        "open_pipeline_expected": round(sum(d["expected_revenue"] for d in open_deals)),
        "open_deal_count": len(open_deals),
        "won_this_month": {
            "count": len(won_now),
            "value": sum(d["value"] for d in won_now),
        },
        "late_deal_count": sum(1 for d in open_deals if d["is_late"]),
        "monthly_won": list(monthly.values()),
        "funnel": funnel,
        "pipeline_by_stage": by_stage,
        "recent_activity": recent,
        "follow_ups": follow_ups,
    }


@router.get("/dashboard")
def dashboard(conn: Connection = Depends(get_conn)):
    return build_dashboard(conn, clock.today())
