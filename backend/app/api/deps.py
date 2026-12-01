"""FastAPI dependencies: services live on app.state, created in the lifespan."""

from typing import Annotated

from fastapi import Depends, Request

from app.loaders.csv_loader import LoadReport
from app.services.query_service import QueryService
from app.services.resolution_service import ResolutionService


def get_resolution_service(request: Request) -> ResolutionService:
    return request.app.state.resolution_service


def get_query_service(request: Request) -> QueryService:
    return request.app.state.query_service


def get_load_report(request: Request) -> LoadReport:
    return request.app.state.load_report


Resolution = Annotated[ResolutionService, Depends(get_resolution_service)]
Queries = Annotated[QueryService, Depends(get_query_service)]
Report = Annotated[LoadReport, Depends(get_load_report)]
