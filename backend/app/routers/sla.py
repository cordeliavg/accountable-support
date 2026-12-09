"""The SLA targets for each priority."""

from fastapi import APIRouter

from app.sla import SlaTarget, targets

router = APIRouter(tags=["sla"])


@router.get("/sla/targets")
def list_targets() -> list[SlaTarget]:
    return targets()
