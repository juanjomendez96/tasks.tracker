from contextlib import asynccontextmanager

from fastapi import FastAPI, Request
from fastapi.exceptions import RequestValidationError
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import JSONResponse
from sqlalchemy import select, text

from app.api import router as api_router
from app.config import settings
from app.db import SessionLocal, engine
from app.mcp_server import build_app, mcp
from app.models import Project
from app.services import crypto, projects, scheduler, users
from app.services.errors import Forbidden, Invalid, NotFound, TooLarge, Unauthenticated

mcp_app = build_app()


@asynccontextmanager
async def lifespan(_: FastAPI):
    crypto.check_secret_key()  # refuses to start without TRACKER_SECRET_KEY
    async with SessionLocal() as db:
        # Seed a first project so the board is never empty on a fresh install.
        if await db.scalar(select(Project.id).limit(1)) is None:
            await projects.seed_first_project(db)
        await users.bootstrap_admin(db)
    runner = scheduler.start()  # scheduled reports (TT-023); TRACKER_SCHEDULER=off disables it
    try:
        async with mcp.session_manager.run():  # sub-app lifespans don't run when mounted
            yield
    finally:
        await scheduler.stop(runner)
    await engine.dispose()


app = FastAPI(title="Tasks Tracker", lifespan=lifespan)

app.add_middleware(
    CORSMiddleware,
    allow_origins=settings.cors_origins,
    allow_methods=["*"],
    allow_headers=["*"],
)


@app.exception_handler(NotFound)
async def not_found_handler(_: Request, exc: NotFound) -> JSONResponse:
    return JSONResponse({"detail": str(exc)}, status_code=404)


@app.exception_handler(Forbidden)
async def forbidden_handler(_: Request, exc: Forbidden) -> JSONResponse:
    return JSONResponse({"detail": str(exc)}, status_code=403)


@app.exception_handler(Unauthenticated)
async def unauthenticated_handler(_: Request, exc: Unauthenticated) -> JSONResponse:
    return JSONResponse({"detail": str(exc)}, status_code=401)


@app.exception_handler(Invalid)
async def invalid_handler(_: Request, exc: Invalid) -> JSONResponse:
    return JSONResponse({"detail": str(exc)}, status_code=422)


@app.exception_handler(TooLarge)
async def too_large_handler(_: Request, exc: TooLarge) -> JSONResponse:
    return JSONResponse({"detail": str(exc)}, status_code=413)


@app.exception_handler(RequestValidationError)
async def validation_handler(_: Request, exc: RequestValidationError) -> JSONResponse:
    # Leave out each error's `input`: it can hold a NaN, which JSON cannot carry (a 500 otherwise).
    detail = [{k: e[k] for k in ("type", "loc", "msg")} for e in exc.errors()]
    return JSONResponse({"detail": detail}, status_code=422)


@app.get("/health")
async def health() -> dict[str, str]:
    async with engine.connect() as conn:
        await conn.execute(text("SELECT 1"))
    return {"status": "ok"}


app.include_router(api_router)
app.mount("/", mcp_app)  # serves /mcp; mounted last so API routes win
