from contextlib import asynccontextmanager
import logging

from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware

from app.api.v1.router import api_router
from app.core.config import get_settings
from app.core.exceptions import register_exception_handlers
from app.core.middleware import JWTAuthMiddleware
from app.db.session import ensure_database_and_tables

logger = logging.getLogger("codeaudit")


@asynccontextmanager
async def lifespan(_: FastAPI):
    db_ok, message = ensure_database_and_tables()
    if db_ok:
        logger.info(message)
    else:
        logger.warning(
            "%s Server started in degraded mode until MySQL is available.", message
        )
    yield


def create_application() -> FastAPI:
    settings = get_settings()
    app = FastAPI(
        title=settings.APP_NAME,
        version=settings.APP_VERSION,
        description=(
            "AI-Powered Intelligent Source Code Quality Assessment, "
            "Bug Detection, and Automated Correction System."
        ),
        lifespan=lifespan,
    )

    # Order matters: JWTAuthMiddleware runs inner; CORSMiddleware runs outer
    # so CORS headers are present on all responses including 401/422 errors.
    app.add_middleware(JWTAuthMiddleware)
    app.add_middleware(
        CORSMiddleware,
        allow_origins=settings.cors_origins_list,
        allow_credentials=True,
        allow_methods=["*"],
        allow_headers=["*"],
    )

    register_exception_handlers(app)

    # Primary REST routes (/auth/*, /users/profile, /code/*, /analysis/*, /reports/*)
    app.include_router(api_router)
    # Versioned /api/v1 alias for clients/proxies configured with /api/v1 prefix
    app.include_router(api_router, prefix="/api/v1", include_in_schema=False)

    @app.get("/")
    def root():
        return {
            "name": settings.APP_NAME,
            "version": settings.APP_VERSION,
            "docs_url": "/docs",
            "health_url": "/health",
        }

    return app


app = create_application()
