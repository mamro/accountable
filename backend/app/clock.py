"""One place for "today" and "now", so tests and the end-to-end run can fix the date."""

import os
from datetime import date, datetime, timezone

TS_FORMAT = "%Y-%m-%dT%H:%M:%SZ"


def today() -> date:
    fixed = os.environ.get("ACCOUNTABLE_TODAY")
    if fixed:
        return date.fromisoformat(fixed)
    return date.today()


def now() -> str:
    """Current moment as a UTC ISO timestamp. With a fixed today, the date is that day."""
    current = datetime.now(timezone.utc)
    fixed = os.environ.get("ACCOUNTABLE_TODAY")
    if fixed:
        d = date.fromisoformat(fixed)
        current = current.replace(year=d.year, month=d.month, day=d.day)
    return current.strftime(TS_FORMAT)


def normalize_timestamp(value: str) -> str:
    """Parse an ISO timestamp (with Z or an offset) and return it as UTC in the stored format."""
    parsed = datetime.fromisoformat(value.replace("Z", "+00:00"))
    if parsed.tzinfo is None:
        parsed = parsed.replace(tzinfo=timezone.utc)
    return parsed.astimezone(timezone.utc).strftime(TS_FORMAT)
