from datetime import datetime, timezone
from typing import Any, Dict

from fastapi import APIRouter, status
from fastapi.responses import JSONResponse

from app.core.config import get_settings
from app.db.session import check_database_health, test_database_connection_details

router = APIRouter(tags=["Health"])


@router.get("/health")
def health_check() -> Dict[str, Any]:
    """Return real runtime status of the API server, MySQL database, and Gemini configuration."""
    settings = get_settings()
    db_ok, db_status = check_database_health()
    gemini_configured = bool(settings.GEMINI_API_KEY.strip())

    return {
        "status": "healthy" if db_ok else "degraded",
        "app": settings.APP_NAME,
        "version": settings.APP_VERSION,
        "environment": settings.ENVIRONMENT,
        "timestamp": datetime.now(timezone.utc).isoformat(),
        "services": {
            "mysql": {
                "connected": db_ok,
                "status": db_status,
                "host": settings.MYSQL_HOST,
                "port": settings.MYSQL_PORT,
                "database": settings.MYSQL_DATABASE,
            },
            "gemini_ai": {
                "configured": gemini_configured,
                "model": settings.GEMINI_MODEL,
            },
        },
    }


@router.get("/health/db")
def database_connection_test() -> JSONResponse:
    """
    Live MySQL database connection test endpoint.
    Returns HTTP 200 with server version & tables when connected, or HTTP 503 with exact error.
    """
    details = test_database_connection_details()
    http_status = (
        status.HTTP_200_OK
        if details["connected"]
        else status.HTTP_503_SERVICE_UNAVAILABLE
    )
    return JSONResponse(status_code=http_status, content=details)
