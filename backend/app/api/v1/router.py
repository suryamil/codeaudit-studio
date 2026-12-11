from fastapi import APIRouter

from app.api.v1.endpoints import analysis, auth, code, health, reports, users

api_router = APIRouter()
api_router.include_router(health.router)
api_router.include_router(auth.router)
api_router.include_router(users.router)
api_router.include_router(code.router)
api_router.include_router(analysis.router)
api_router.include_router(reports.router)
