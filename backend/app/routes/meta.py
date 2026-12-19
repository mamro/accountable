from fastapi import APIRouter

from .. import rules

router = APIRouter()


@router.get("/meta")
def meta():
    return {
        "stages": rules.STAGES,
        "contact_statuses": rules.CONTACT_STATUSES,
        "activity_types": rules.ACTIVITY_TYPES,
    }
