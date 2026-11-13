from fastapi import APIRouter, Depends

from app.api import (
    activity,
    analytics,
    auth,
    boards,
    canvas,
    comments,
    customise,
    events,
    ideas,
    images,
    links,
    me,
    milestones,
    projects,
    reports,
    roadmap,
    search,
    sessions,
    tasks,
    tokens,
    users,
)
from app.auth import current_principal

router = APIRouter(prefix="/api")
router.include_router(auth.public_router)  # sign-in steps: the only routes without a login

protected = APIRouter(dependencies=[Depends(current_principal)])
for module in (
    projects,
    boards,
    customise,
    tasks,
    links,
    milestones,
    comments,
    ideas,
    sessions,
    events,
    users,
    me,
    tokens,
    activity,
    analytics,
    reports,
    roadmap,
    canvas,
    search,
    images,
):
    protected.include_router(module.router)
router.include_router(protected)
