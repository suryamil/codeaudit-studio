from typing import Iterable

from fastapi import Request, status
from fastapi.responses import JSONResponse
from starlette.middleware.base import BaseHTTPMiddleware

from app.core.security import decode_token

PUBLIC_EXACT_PATHS = {
    "/",
    "/health",
    "/health/db",
    "/api/v1/health",
    "/api/v1/health/db",
    "/docs",
    "/redoc",
    "/openapi.json",
    "/auth/register",
    "/auth/login",
    "/auth/refresh",
    "/api/v1/auth/register",
    "/api/v1/auth/login",
    "/api/v1/auth/refresh",
}


class JWTAuthMiddleware(BaseHTTPMiddleware):
    """
    Middleware enforcing JWT Bearer authentication on protected routes.
    Attaches decoded `user_id` and `token_claims` onto `request.state`.
    """

    def __init__(self, app, public_paths: Iterable[str] | None = None) -> None:
        super().__init__(app)
        self.public_paths = set(public_paths) if public_paths else PUBLIC_EXACT_PATHS

    def _is_public(self, request: Request) -> bool:
        if request.method == "OPTIONS":
            return True
        path = request.url.path.rstrip("/") or "/"
        return path in self.public_paths

    async def dispatch(self, request: Request, call_next):
        if self._is_public(request):
            return await call_next(request)

        auth_header = request.headers.get("Authorization", "")
        if not auth_header.startswith("Bearer "):
            return JSONResponse(
                status_code=status.HTTP_401_UNAUTHORIZED,
                content={
                    "success": False,
                    "error": {
                        "code": "AUTHENTICATION_REQUIRED",
                        "message": "Authentication credentials were not provided.",
                    },
                },
                headers={"WWW-Authenticate": "Bearer"},
            )

        token = auth_header.removeprefix("Bearer ").strip()
        if not token:
            return JSONResponse(
                status_code=status.HTTP_401_UNAUTHORIZED,
                content={
                    "success": False,
                    "error": {
                        "code": "AUTHENTICATION_REQUIRED",
                        "message": "Bearer token is empty.",
                    },
                },
                headers={"WWW-Authenticate": "Bearer"},
            )

        try:
            claims = decode_token(token, expected_type="access")
            request.state.user_id = int(claims["sub"])
            request.state.token_claims = claims
        except (ValueError, KeyError, TypeError):
            return JSONResponse(
                status_code=status.HTTP_401_UNAUTHORIZED,
                content={
                    "success": False,
                    "error": {
                        "code": "INVALID_OR_EXPIRED_TOKEN",
                        "message": "Invalid or expired authentication token.",
                    },
                },
                headers={"WWW-Authenticate": "Bearer"},
            )

        return await call_next(request)
