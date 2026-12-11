from collections.abc import Generator
import threading
from typing import Any, Dict, Tuple

from sqlalchemy import create_engine, inspect, text
from sqlalchemy.engine import Engine
from sqlalchemy.exc import IntegrityError, OperationalError, SQLAlchemyError
from sqlalchemy.orm import Session, sessionmaker

from app.core.config import get_settings
from app.core.exceptions import AppException, DatabaseUnavailableError
from app.db.base import Base


def _build_engine() -> Engine:
    settings = get_settings()
    return create_engine(
        settings.sqlalchemy_database_uri,
        pool_pre_ping=True,
        pool_recycle=1800,
        pool_size=settings.DB_POOL_SIZE,
        max_overflow=settings.DB_MAX_OVERFLOW,
        echo=settings.DB_ECHO,
        connect_args={"connect_timeout": 5},
    )


engine: Engine = _build_engine()
SessionLocal = sessionmaker(autocommit=False, autoflush=False, bind=engine)

_schema_lock = threading.Lock()
_schema_initialized = False


def ensure_database_and_tables() -> Tuple[bool, str]:
    """
    Create the MySQL database if it does not exist and initialize all SQLAlchemy tables.
    Returns (success, status_message) without crashing application startup if MySQL is offline.
    """
    global _schema_initialized
    settings = get_settings()
    with _schema_lock:
        try:
            server_engine = create_engine(
                settings.mysql_server_uri,
                pool_pre_ping=True,
                connect_args={"connect_timeout": 5},
            )
            safe_db_name = settings.MYSQL_DATABASE.replace("`", "")
            with server_engine.begin() as conn:
                conn.execute(
                    text(
                        f"CREATE DATABASE IF NOT EXISTS `{safe_db_name}` "
                        "CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci"
                    )
                )
            server_engine.dispose()

            # Import all ORM models so Base.metadata includes all 6 tables
            import app.models  # noqa: F401

            Base.metadata.create_all(bind=engine)
            _schema_initialized = True
            return True, f"Connected to MySQL database '{settings.MYSQL_DATABASE}'."
        except SQLAlchemyError as exc:
            _schema_initialized = False
            return False, f"MySQL unavailable ({exc.__class__.__name__}): {exc}"


def check_database_health() -> Tuple[bool, str]:
    """Run a lightweight connectivity check against MySQL."""
    try:
        with engine.connect() as conn:
            conn.execute(text("SELECT 1"))
        return True, "connected"
    except SQLAlchemyError as exc:
        return False, f"disconnected: {exc.__class__.__name__}"


def test_database_connection_details() -> Dict[str, Any]:
    """
    Execute a live MySQL diagnostic check verifying server reachability,
    database existence, SQLAlchemy table creation, and MySQL server version.
    """
    settings = get_settings()
    if not _schema_initialized:
        ensure_database_and_tables()

    try:
        with engine.connect() as conn:
            conn.execute(text("SELECT 1"))
            version_row = conn.execute(text("SELECT VERSION()")).scalar()
            current_db = conn.execute(text("SELECT DATABASE()")).scalar()

        inspector = inspect(engine)
        tables = sorted(inspector.get_table_names())
        return {
            "connected": True,
            "driver": "pymysql",
            "host": settings.MYSQL_HOST,
            "port": settings.MYSQL_PORT,
            "database": current_db or settings.MYSQL_DATABASE,
            "mysql_version": str(version_row) if version_row else None,
            "tables": tables,
            "error": None,
        }
    except SQLAlchemyError as exc:
        return {
            "connected": False,
            "driver": "pymysql",
            "host": settings.MYSQL_HOST,
            "port": settings.MYSQL_PORT,
            "database": settings.MYSQL_DATABASE,
            "mysql_version": None,
            "tables": [],
            "error": f"{exc.__class__.__name__}: {exc}",
        }


def get_db() -> Generator[Session, None, None]:
    """
    FastAPI dependency yielding a MySQL database session.
    Lazily ensures database/tables exist if MySQL came online after server startup.
    """
    if not _schema_initialized:
        ensure_database_and_tables()

    db = SessionLocal()
    try:
        yield db
    except IntegrityError as exc:
        db.rollback()
        raise AppException(
            message="Database integrity constraint violated (duplicate or invalid reference).",
            status_code=409,
            code="DATABASE_INTEGRITY_ERROR",
        ) from exc
    except OperationalError as exc:
        db.rollback()
        raise DatabaseUnavailableError(
            "Unable to communicate with MySQL database. Verify MySQL is running and credentials in backend/.env are valid."
        ) from exc
    except SQLAlchemyError as exc:
        db.rollback()
        raise DatabaseUnavailableError(
            "Database query failed while communicating with MySQL."
        ) from exc
    finally:
        db.close()
