"""Top-level API router aggregating route modules."""

from fastapi import APIRouter

from app.api.routes.analysis import router as analysis_router
from app.api.routes.auth import router as auth_router
from app.api.routes.briefs import router as briefs_router
from app.api.routes.health import router as health_router
from app.api.routes.projects import router as projects_router
from app.api.routes.requests import router as requests_router
from app.api.routes.review import router as review_router

api_router = APIRouter()
api_router.include_router(health_router)
api_router.include_router(auth_router)
api_router.include_router(projects_router)
api_router.include_router(requests_router)
api_router.include_router(analysis_router)
api_router.include_router(review_router)
api_router.include_router(briefs_router)
