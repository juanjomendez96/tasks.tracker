from fastapi import APIRouter, Depends

from app.api import (
    auth,
    boards,
    comments,
    customise,
    events,
    ideas,
    links,
    projects,
    sessions,
    tasks,
)
from app.auth import authenticate

router = APIRouter(prefix="/api")
router.include_router(auth.public_router)  # sign-in steps: the only routes without a login

protected = APIRouter(dependencies=[Depends(authenticate)])
for module in (projects, boards, customise, tasks, links, comments, ideas, sessions, events):
    protected.include_router(module.router)
router.include_router(protected)
