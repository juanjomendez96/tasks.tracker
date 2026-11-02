from fastapi import APIRouter, Depends

from app.api import boards, customise, events, ideas, links, projects, sessions, tasks
from app.auth import require_token

router = APIRouter(prefix="/api", dependencies=[Depends(require_token)])
for module in (projects, boards, customise, tasks, links, ideas, sessions, events):
    router.include_router(module.router)
