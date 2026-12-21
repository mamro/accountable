"""Sample data. Dates are relative to `today`, so there are always late deals and overdue follow-ups.

`npm run seed` runs this file: it wipes the database and loads the sample data again.
The app never loads the sample data by itself.
"""

import calendar
import sys
from datetime import date, datetime, timedelta, timezone

from sqlalchemy import delete, insert
from sqlalchemy.engine import Connection, Engine

from backend import migrations

from . import clock
from .db import activities, contacts, deals, insert_id, make_engine, metadata, organizations
from .settings import load_settings
from .rules import default_probability, stage_label

ORGS = [
    (
        "Northwind Logistics",
        "northwindlogistics.com",
        "Logistics",
        "Regional freight and warehousing. Runs 40 trucks out of two depots.",
    ),
    (
        "Brightleaf Software",
        "brightleaf.io",
        "Software",
        "Mid-size SaaS company. Long-standing customer, renews every year in autumn.",
    ),
    (
        "Harbor Health Partners",
        "harborhealth.org",
        "Healthcare",
        "Group of six outpatient clinics. Buying decisions go through procurement.",
    ),
    (
        "Copperline Retail Group",
        "copperlineretail.com",
        "Retail",
        "Twelve home goods stores. Wants better loyalty and stock tools.",
    ),
    (
        "Ironbridge Construction",
        "ironbridgebuild.com",
        "Construction",
        "Commercial builder with sites across three counties.",
    ),
    (
        "Lumen Learning Academy",
        "lumenacademy.edu",
        "Education",
        "Private school network. Budgets are set each spring.",
    ),
    (
        "Saltmarsh Foods",
        "saltmarshfoods.com",
        "Food and drink",
        "Packaged food maker. Quality and traceability are the main concerns.",
    ),
    (
        "Tidewater Energy",
        "tidewaterenergy.com",
        "Energy",
        "Regional power and grid operator. Large contracts, slow sign-off.",
    ),
    ("Fernhill Dental Group", "fernhilldental.com", "Healthcare", None),
    (
        "Quarry Lane Studios",
        "quarrylane.studio",
        "Design",
        "Small creative studio. Quick decisions, small budgets.",
    ),
]

# (org index, first, last, job title, status)
CONTACTS = [
    (0, "Priya", "Raman", "Operations Director", "customer"),
    (0, "Tom", "Becker", "Fleet Manager", "lead"),
    (0, "Lena", "Ortiz", "Chief Financial Officer", "qualified"),
    (1, "Marcus", "Hale", "Chief Technology Officer", "customer"),
    (1, "Sofia", "Lindqvist", "Product Lead", "qualified"),
    (1, "Dev", "Patel", "Engineering Manager", "lead"),
    (2, "Hannah", "Cole", "Clinical Director", "customer"),
    (2, "Victor", "Nunez", "Procurement Lead", "lead"),
    (2, "Grace", "Okafor", "Practice Manager", "qualified"),
    (3, "Elena", "Rossi", "Head of Retail", "customer"),
    (3, "Jonas", "Weber", "Store Operations Lead", "lead"),
    (3, "Mia", "Tanaka", "Senior Buyer", "qualified"),
    (4, "Colin", "Maddox", "Project Director", "customer"),
    (4, "Ruth", "Abara", "Site Manager", "lead"),
    (4, "Hugo", "Silva", "Estimator", "qualified"),
    (5, "Naomi", "Fischer", "Head of Digital Learning", "customer"),
    (5, "Owen", "Price", "IT Coordinator", "lead"),
    (5, "Aisha", "Bello", "Dean of Studies", "qualified"),
    (6, "Isla", "Brennan", "Managing Director", "customer"),
    (6, "Raj", "Mehta", "Supply Chain Lead", "lead"),
    (6, "Camille", "Durand", "Quality Manager", "qualified"),
    (7, "Gareth", "Lloyd", "Head of Procurement", "customer"),
    (7, "Yuki", "Sato", "Project Engineer", "lead"),
    (7, "Maria", "Gomez", "Finance Director", "qualified"),
    (8, "Peter", "Novak", "Practice Owner", "customer"),
    (8, "Zoe", "Whitaker", "Office Manager", "lead"),
    (9, "Felix", "Armstrong", "Creative Director", "customer"),
    (9, "Hana", "Kovacs", "Producer", "lead"),
]

# Open deals: (name, org, contact, stage, value, days from today (negative is late), hand-set probability).
# The order within a stage is the stored board order, on purpose not alphabetical.
OPEN_DEALS = [
    ("Site safety app", 4, 13, "new", 18500, -9, None),
    ("Route optimisation pilot", 0, 1, "new", 28000, 96, None),
    ("Studio asset library", 9, 27, "new", 9500, 150, None),
    ("Spring store refit", 3, 10, "new", 64000, 75, 20),
    ("Clinic scheduling rollout", 2, 7, "new", 42000, 120, None),
    ("Supplier tracking system", 6, 19, "qualified", 52000, 45, 35),
    ("Dental booking widget", 8, 25, "qualified", 4200, 21, None),
    ("Billing platform upgrade", 1, 4, "qualified", 88000, -14, None),
    ("Learning portal licences", 5, 17, "qualified", 36000, 60, None),
    ("Fleet telematics", 0, 2, "qualified", 74000, 33, None),
    ("Loyalty programme build", 3, 11, "proposal", 47500, 28, None),
    ("Smart meter analytics", 7, 23, "proposal", 120000, 50, None),
    ("Patient intake forms", 2, 8, "proposal", 31000, -22, 40),
    ("Kitchen quality tracking", 6, 20, "proposal", 22000, -3, None),
    ("Estimating tool", 4, 14, "proposal", 26000, 66, None),
    ("Campus device programme", 5, 15, "negotiation", 67000, 35, None),
    ("Annual platform renewal", 1, 3, "negotiation", 96000, -38, 85),
    ("Grid maintenance contract", 7, 21, "negotiation", 180000, 40, None),
    ("Warehouse routing upgrade", 0, 0, "negotiation", 58000, 24, None),
]
# Won deals: (name, org, contact, value, months back, day of month)
WON_DEALS = [
    ("Smart grid sensor pack", 7, 21, 76000, 0, 99),
    ("Dispatch dashboard", 0, 0, 52000, 0, 1),
    ("Data warehouse setup", 1, 3, 41000, 1, 18),
    ("Telehealth pilot", 2, 6, 28000, 2, 22),
    ("Safety training modules", 4, 12, 15500, 2, 6),
    ("Retail analytics pack", 3, 9, 22000, 3, 14),
    ("Dental records import", 8, 24, 4000, 5, 9),
    ("Menu costing tool", 6, 18, 9800, 7, 25),
    ("Intranet refresh", 5, 15, 6500, 10, 12),
]
# Lost deals: (name, org, contact, value, days ago)
LOST_DEALS = [
    ("Print shop kiosk", 3, 10, 18000, 12),
    ("Training video series", 9, 26, 12500, 41),
    ("Clinic wifi upgrade", 2, 7, 39000, 96),
    ("Depot automation study", 0, 1, 65000, 150),
]

NOTES = [
    "Went through their requirements and shared the summary with the team.",
    "They are comparing us with one other supplier. Decision expected soon.",
    "Budget is approved for this year. Waiting on a signature.",
    "Asked for a reference customer in the same industry.",
    "Their lead is on leave until next week. Agreed to pick this up then.",
    "Sent the revised scope. Two items moved to a later phase.",
]
CALLS = [
    "Phone call about timing and next steps.",
    "Quick call to check how the pilot is going.",
    "Called to talk through pricing. They asked for a smaller first phase.",
    "Intro call. Good fit for what we offer.",
    "Spoke about the contract terms. Legal will review this week.",
]
EMAILS = [
    "Sent the proposal and a short summary of costs.",
    "Emailed the case study they asked for.",
    "Replied to their questions about onboarding and support.",
    "Shared dates for a demo with their team.",
    "Sent the updated quote with the agreed discount.",
]
FOLLOW_UP_TEXT = [
    "Check in after they have read the proposal.",
    "Send the revised quote.",
    "Book a demo with their team.",
    "Ask about the budget decision.",
    "Call to confirm the start date.",
    "Share the reference customer details.",
    "Follow up on the contract review.",
]
# (days from today, done)
FOLLOW_UPS = [
    (-2, False),
    (-5, False),
    (-9, False),
    (-16, False),
    (1, False),
    (2, False),
    (4, False),
    (6, False),
    (12, False),
    (25, False),
    (-6, True),
    (-1, True),
    (3, True),
]


def _month_date(today: date, months_back: int, day: int) -> date:
    """The given day in the month `months_back` before today's month; never after today."""
    index = today.year * 12 + (today.month - 1) - months_back
    year, month = divmod(index, 12)
    month += 1
    day = min(day, calendar.monthrange(year, month)[1])
    result = date(year, month, day)
    return min(result, today)


def _stamp(day: date, hour: int) -> str:
    return datetime(day.year, day.month, day.day, hour, 0, 0, tzinfo=timezone.utc).strftime(
        clock.TS_FORMAT
    )


def load_seed(conn: Connection, today: date) -> dict:
    created = _stamp(today - timedelta(days=120), 9)
    org_ids = _insert_organizations(conn, created)
    contact_ids = _insert_contacts(conn, org_ids, created)
    specs = _deal_specs(today)
    deal_ids = _insert_deals(conn, specs, org_ids, contact_ids)
    rows = _stage_change_rows(specs, deal_ids, today)
    rows += _note_call_email_rows(specs, contact_ids, deal_ids, today)
    conn.execute(insert(activities), rows)
    return {
        "organizations": len(org_ids),
        "contacts": len(contact_ids),
        "deals": len(deal_ids),
        "activities": len(rows),
    }


def _insert_organizations(conn: Connection, created: str) -> list[int]:
    return [
        insert_id(
            conn,
            insert(organizations).values(
                name=name, website=website, industry=industry, notes=notes, created_at=created
            ),
        )
        for name, website, industry, notes in ORGS
    ]


def _insert_contacts(conn: Connection, org_ids: list[int], created: str) -> list[int]:
    contact_ids: list[int] = []
    for org, first, last, title, status in CONTACTS:
        slug = f"{first}.{last}".lower()
        domain = ORGS[org][1]
        contact_ids.append(
            insert_id(
                conn,
                insert(contacts).values(
                    organization_id=org_ids[org],
                    first_name=first,
                    last_name=last,
                    email=f"{slug}@{domain}",
                    phone=f"+1 555 01{len(contact_ids) + 10:02d} {3000 + len(contact_ids) * 37}",
                    job_title=title,
                    status=status,
                    created_at=created,
                ),
            )
        )
    return contact_ids


def _deal_specs(today: date) -> list[tuple]:
    """Every deal as (name, org, contact, stage, value, close, probability)."""
    specs = []
    for name, org, contact, stage, value, offset, hand in OPEN_DEALS:
        probability = hand if hand is not None else default_probability(stage)
        specs.append(
            (name, org, contact, stage, value, today + timedelta(days=offset), probability)
        )
    for name, org, contact, value, back, day in WON_DEALS:
        specs.append((name, org, contact, "won", value, _month_date(today, back, day), 100))
    for name, org, contact, value, ago in LOST_DEALS:
        specs.append((name, org, contact, "lost", value, today - timedelta(days=ago), 0))
    return specs


def _insert_deals(
    conn: Connection, specs: list[tuple], org_ids: list[int], contact_ids: list[int]
) -> list[int]:
    next_position: dict[str, int] = {}
    deal_ids = []
    for name, org, contact, stage, value, close, prob in specs:
        pos = next_position.get(stage, 0)
        next_position[stage] = pos + 1
        deal_ids.append(
            insert_id(
                conn,
                insert(deals).values(
                    name=name,
                    organization_id=org_ids[org],
                    contact_id=contact_ids[contact],
                    stage=stage,
                    value=value,
                    probability=prob,
                    close_date=close.isoformat(),
                    position=pos,
                    created_at=_stamp(close - timedelta(days=60), 10),
                ),
            )
        )
    return deal_ids


def _stage_change_rows(specs: list[tuple], deal_ids: list[int], today: date) -> list[dict]:
    """One stage-change entry for each Won, Lost and Negotiation deal."""
    came_from = {"won": "negotiation", "lost": "proposal", "negotiation": "proposal"}
    negotiation_days = [4, 11, 19, 30]
    negotiation_seen = 0
    rows = []
    for i, (_name, _org, _contact, stage, _value, close, _prob) in enumerate(specs):
        if stage not in came_from:
            continue
        if stage == "negotiation":
            when = today - timedelta(days=negotiation_days[negotiation_seen])
            negotiation_seen += 1
        else:
            when = min(close, today - timedelta(days=1))  # never stamp at or after "now"
        rows.append(
            dict(
                type="stage_change",
                contact_id=None,
                deal_id=deal_ids[i],
                description=f"Moved from {stage_label(came_from[stage])} to {stage_label(stage)}",
                occurred_at=_stamp(when, 15),
                follow_up_date=None,
                done=False,
            )
        )
    return rows


ACTIVITY_POOLS = {"note": NOTES, "call": CALLS, "email": EMAILS}
ACTIVITY_KINDS = ["call", "email", "note"]


def _note_call_email_rows(
    specs: list[tuple], contact_ids: list[int], deal_ids: list[int], today: date
) -> list[dict]:
    """One entry for each contact, plus one for each recently active deal."""
    contact_only = _contact_only_items(contact_ids)
    deal_linked = _deal_linked_items(specs, contact_ids, deal_ids, today)
    _add_follow_ups(contact_only, deal_linked, today)

    rows = []
    for n, item in enumerate(contact_only + deal_linked):
        description = item["description"]
        if item.get("follow_up"):
            description = FOLLOW_UP_TEXT[n % len(FOLLOW_UP_TEXT)]
        rows.append(
            dict(
                type=item["type"],
                contact_id=item["contact_id"],
                deal_id=item["deal_id"],
                description=description,
                occurred_at=_stamp(today - timedelta(days=item["days_ago"]), 9 + n % 8),
                follow_up_date=item.get("follow_up"),
                done=item.get("done", False),
            )
        )
    return rows


def _contact_only_items(contact_ids: list[int]) -> list[dict]:
    items = []
    for ci in range(len(CONTACTS)):
        kind = ACTIVITY_KINDS[ci % 3]
        pool = ACTIVITY_POOLS[kind]
        items.append(
            dict(
                type=kind,
                contact_id=contact_ids[ci],
                deal_id=None,
                description=pool[(ci * 2) % len(pool)],
                days_ago=3 + (ci * 7) % 85,
            )
        )
    return items


def _recently_active_deals(specs: list[tuple], today: date) -> list[int]:
    """Every open deal, and the won or lost deals that closed recently."""
    active = list(range(len(OPEN_DEALS)))
    for i in range(len(OPEN_DEALS), len(specs)):
        stage, close = specs[i][3], specs[i][5]
        age = (today - close).days
        if (stage == "won" and age <= 90) or (stage == "lost" and age <= 60):
            active.append(i)
    return active


def _deal_linked_items(
    specs: list[tuple], contact_ids: list[int], deal_ids: list[int], today: date
) -> list[dict]:
    items = []
    for n, i in enumerate(_recently_active_deals(specs, today)):
        kind = ACTIVITY_KINDS[(n + 1) % 3]
        pool = ACTIVITY_POOLS[kind]
        days_ago = 2 + (n * 11) % 60
        if i >= len(OPEN_DEALS):
            days_ago = (today - specs[i][5]).days + 2 + n % 5
        items.append(
            dict(
                type=kind,
                contact_id=contact_ids[specs[i][2]],
                deal_id=deal_ids[i],
                description=pool[(n * 3 + 1) % len(pool)],
                days_ago=days_ago,
            )
        )
    return items


def _add_follow_ups(contact_only: list[dict], deal_linked: list[dict], today: date) -> None:
    followable = deal_linked[::2][:7] + contact_only[::4][:6]
    for (offset, done), item in zip(FOLLOW_UPS, followable):
        item["follow_up"] = (today + timedelta(days=offset)).isoformat()
        item["done"] = done
        item["days_ago"] = max(item["days_ago"], -offset + 3)


def reset_database(engine: Engine, today: date | None = None) -> dict:
    """Migrate, delete every row (children first) and load the sample data again."""
    migrations.run(engine)
    with engine.begin() as conn:
        for table in reversed(metadata.sorted_tables):
            conn.execute(delete(table))
        return load_seed(conn, today or clock.today())


def main(argv: list[str]) -> int:
    settings = load_settings()
    engine = make_engine(settings)
    if not settings.is_sqlite and "--yes" not in argv:
        print(f"This would delete all data in {engine.url.render_as_string()}")
        print("Run it again with --yes to go ahead.")
        return 1
    counts = reset_database(engine)
    engine.dispose()
    print("Sample data loaded:", ", ".join(f"{n} {k}" for k, n in counts.items()))
    return 0


if __name__ == "__main__":
    sys.exit(main(sys.argv[1:]))
