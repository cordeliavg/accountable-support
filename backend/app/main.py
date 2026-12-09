"""The FastAPI app. Routers in app/routers are picked up automatically."""

import sys
from contextlib import asynccontextmanager

from fastapi import APIRouter, FastAPI
from sqlalchemy import inspect

from app import routers
from app.db import make_engine, metadata
from app.discovery import import_submodules
from app.models import load_tables
from app.seed import reset_database


def prepare_database(engine) -> None:
    """Fills a new database with the sample data, and adds any tables a new feature brought."""
    load_tables()
    if not inspect(engine).has_table("tickets"):
        reset_database(engine)
    else:
        metadata.create_all(engine)


def create_app(engine=None) -> FastAPI:
    engine = engine or make_engine()

    @asynccontextmanager
    async def lifespan(app: FastAPI):
        prepare_database(engine)
        yield
        engine.dispose()

    app = FastAPI(title="Accountable Support", lifespan=lifespan)
    app.state.engine = engine

    api = APIRouter(prefix="/api")

    @api.get("/health")
    def health() -> dict[str, str]:
        return {"status": "ok"}

    for module in import_submodules(sys.modules[routers.__name__]):
        api.include_router(module.router)
    app.include_router(api)
    return app


app = create_app()
