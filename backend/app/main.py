"""App factory. `uvicorn app.main:app` serves the default instance."""

import logging
from collections.abc import AsyncIterator
from contextlib import asynccontextmanager

from fastapi import FastAPI, Request
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import JSONResponse

from app.api.routes import bets, fixtures, meta, traders
from app.config import Settings
from app.domain.requirements import InvalidResult
from app.domain.settlement import SettlementError
from app.loaders.csv_loader import load_catalog
from app.repository.output_store import OutputStore
from app.services.errors import NotFound
from app.services.query_service import QueryService
from app.services.resolution_service import Clock, ResolutionService, utc_now

logger = logging.getLogger(__name__)


def create_app(settings: Settings | None = None, clock: Clock = utc_now) -> FastAPI:
    settings = settings or Settings.from_env()

    @asynccontextmanager
    async def lifespan(app: FastAPI) -> AsyncIterator[None]:
        catalog, report = load_catalog(settings.source_dir)
        resolution = ResolutionService(catalog, OutputStore(settings.output_dir), clock)
        app.state.load_report = report
        app.state.resolution_service = resolution
        app.state.query_service = QueryService(resolution)
        logger.info("serving %d fixtures, %d bets", len(catalog.fixtures), len(catalog.bets))
        yield

    app = FastAPI(title="Runshop Bet Resolution", version="0.1.0", lifespan=lifespan)
    app.add_middleware(
        CORSMiddleware,
        allow_origins=list(settings.cors_origins),
        allow_methods=["*"],
        allow_headers=["*"],
    )
    for module in (fixtures, bets, traders, meta):
        app.include_router(module.router)

    @app.exception_handler(NotFound)
    async def not_found(_: Request, exc: NotFound) -> JSONResponse:
        return JSONResponse(status_code=404, content={"detail": str(exc)})

    @app.exception_handler(InvalidResult)
    @app.exception_handler(SettlementError)
    async def unprocessable(_: Request, exc: Exception) -> JSONResponse:
        return JSONResponse(status_code=422, content={"detail": str(exc)})

    return app


app = create_app()
