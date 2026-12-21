"""Pydantic models: request validation and the plain-sentence error messages."""

import re
from datetime import date
from typing import Literal, Optional

from pydantic import BaseModel, ConfigDict, field_validator, model_validator

from .clock import normalize_timestamp
from .db import AUTHOR_COLUMNS

StageId = Literal["new", "qualified", "proposal", "negotiation", "won", "lost"]
ContactStatus = Literal["lead", "qualified", "customer"]
UserActivityType = Literal["note", "call", "email"]

EMAIL_RE = re.compile(r"^[^@\s]+@[^@\s]+\.[^@\s]+$")
URL_RE = re.compile(r"^(https?://)?[^\s/.]+(\.[^\s/.]+)+(/\S*)?$", re.IGNORECASE)


def _blank_to_none(value):
    if isinstance(value, str):
        value = value.strip()
        return value or None
    return value


def _required_text(value, label: str) -> str:
    if value is None or not str(value).strip():
        raise ValueError(f"Enter {label}.")
    return str(value).strip()


def _check_date(value: Optional[str], label: str) -> Optional[str]:
    if value is None or value == "":
        return None
    try:
        return date.fromisoformat(value).isoformat()
    except ValueError:
        raise ValueError(f"Enter {label} as a valid date.")


class Strict(BaseModel):
    model_config = ConfigDict(extra="forbid")

    @model_validator(mode="before")
    @classmethod
    def _ignore_author_fields(cls, data):
        """Who added or changed a record comes from the signed-in user, never from the request."""
        if isinstance(data, dict):
            return {k: v for k, v in data.items() if k not in AUTHOR_COLUMNS}
        return data


def _reject_null(value):
    """Update models make every field optional, but these columns can never be empty."""
    if value is None:
        raise ValueError("This field cannot be empty.")
    return value


# ---- organizations ----------------------------------------------------------


class _OrgFields(Strict):
    @field_validator("website", "industry", "notes", check_fields=False, mode="before")
    @classmethod
    def _blank(cls, v):
        return _blank_to_none(v)

    @field_validator("website", check_fields=False)
    @classmethod
    def _website(cls, v):
        if v is not None and not URL_RE.match(v):
            raise ValueError("Enter a website address such as example.com.")
        return v


class OrganizationCreate(_OrgFields):
    name: str
    website: Optional[str] = None
    industry: Optional[str] = None
    notes: Optional[str] = None

    @field_validator("name", mode="before")
    @classmethod
    def _name(cls, v):
        return _required_text(v, "a name")


class OrganizationUpdate(_OrgFields):
    name: Optional[str] = None
    website: Optional[str] = None
    industry: Optional[str] = None
    notes: Optional[str] = None

    @field_validator("name", mode="before")
    @classmethod
    def _name(cls, v):
        return _required_text(v, "a name")


# ---- contacts ---------------------------------------------------------------


class _ContactFields(Strict):
    @field_validator("email", "phone", "job_title", check_fields=False, mode="before")
    @classmethod
    def _blank(cls, v):
        return _blank_to_none(v)

    @field_validator("email", check_fields=False)
    @classmethod
    def _email(cls, v):
        if v is not None and not EMAIL_RE.match(v):
            raise ValueError("Enter an email address such as name@example.com.")
        return v

    @field_validator("first_name", "last_name", check_fields=False, mode="before")
    @classmethod
    def _names(cls, v, info):
        label = "a first name" if info.field_name == "first_name" else "a last name"
        return _required_text(v, label)


class ContactCreate(_ContactFields):
    organization_id: int
    first_name: str
    last_name: str
    email: Optional[str] = None
    phone: Optional[str] = None
    job_title: Optional[str] = None
    status: ContactStatus = "lead"


class ContactUpdate(_ContactFields):
    organization_id: Optional[int] = None
    first_name: Optional[str] = None
    last_name: Optional[str] = None
    email: Optional[str] = None
    phone: Optional[str] = None
    job_title: Optional[str] = None
    status: Optional[ContactStatus] = None

    _not_null = field_validator("organization_id", "status", mode="before")(
        staticmethod(_reject_null).__func__
    )


# ---- deals ------------------------------------------------------------------


class _DealFields(Strict):
    @field_validator("name", check_fields=False, mode="before")
    @classmethod
    def _name(cls, v):
        return _required_text(v, "a name")

    @field_validator("value", check_fields=False)
    @classmethod
    def _value(cls, v):
        if v is not None and v < 0:
            raise ValueError("Enter a value of 0 or more.")
        return v

    @field_validator("probability", check_fields=False)
    @classmethod
    def _probability(cls, v):
        if v is not None and not 0 <= v <= 100:
            raise ValueError("Enter a probability from 0 to 100.")
        return v

    @field_validator("close_date", check_fields=False, mode="before")
    @classmethod
    def _close(cls, v):
        return _check_date(v, "a close date")


class DealCreate(_DealFields):
    name: str
    organization_id: int
    contact_id: Optional[int] = None
    stage: StageId = "new"
    value: int
    probability: Optional[int] = None
    close_date: str
    position: Optional[int] = None


class DealUpdate(_DealFields):
    name: Optional[str] = None
    organization_id: Optional[int] = None
    contact_id: Optional[int] = None
    stage: Optional[StageId] = None
    value: Optional[int] = None
    probability: Optional[int] = None
    close_date: Optional[str] = None

    _not_null = field_validator(
        "organization_id", "stage", "value", "probability", "close_date", mode="before"
    )(staticmethod(_reject_null).__func__)


class DealMove(Strict):
    stage: StageId
    index: int

    @field_validator("index")
    @classmethod
    def _index(cls, v):
        if v < 0:
            raise ValueError("Enter a position of 0 or more.")
        return v


# ---- activities -------------------------------------------------------------


class _ActivityFields(Strict):
    @field_validator("description", check_fields=False, mode="before")
    @classmethod
    def _description(cls, v):
        return _required_text(v, "a description")

    @field_validator("follow_up_date", check_fields=False, mode="before")
    @classmethod
    def _follow(cls, v):
        return _check_date(v, "a follow-up date")

    @field_validator("occurred_at", check_fields=False, mode="before")
    @classmethod
    def _when(cls, v):
        if v is None or v == "":
            return None
        try:
            return normalize_timestamp(v)
        except (ValueError, TypeError):
            raise ValueError("Enter the time it happened as a valid date and time.")


class ActivityCreate(_ActivityFields):
    type: UserActivityType
    contact_id: Optional[int] = None
    deal_id: Optional[int] = None
    description: str
    occurred_at: Optional[str] = None
    follow_up_date: Optional[str] = None
    done: bool = False


class ActivityUpdate(_ActivityFields):
    type: Optional[UserActivityType] = None
    contact_id: Optional[int] = None
    deal_id: Optional[int] = None
    description: Optional[str] = None
    occurred_at: Optional[str] = None
    follow_up_date: Optional[str] = None
    done: Optional[bool] = None

    _not_null = field_validator("type", "done", mode="before")(staticmethod(_reject_null).__func__)
