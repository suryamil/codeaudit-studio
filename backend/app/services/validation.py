import os
import re
from typing import Optional, Tuple

from fastapi import UploadFile, status

from app.core.exceptions import AppException

MAX_FILE_SIZE_BYTES = 512 * 1024  # 512 KB
MAX_CODE_CHARS = 100_000

SUPPORTED_LANGUAGES = {
    "python",
    "javascript",
    "typescript",
    "java",
    "cpp",
    "c",
    "csharp",
    "go",
    "rust",
    "php",
    "sql",
}

EXTENSION_TO_LANGUAGE = {
    ".py": "python",
    ".js": "javascript",
    ".jsx": "javascript",
    ".mjs": "javascript",
    ".ts": "typescript",
    ".tsx": "typescript",
    ".java": "java",
    ".cpp": "cpp",
    ".cc": "cpp",
    ".cxx": "cpp",
    ".hpp": "cpp",
    ".c": "c",
    ".h": "c",
    ".cs": "csharp",
    ".go": "go",
    ".rs": "rust",
    ".php": "php",
    ".sql": "sql",
    ".txt": None,
}

LANGUAGE_DEFAULT_EXTENSION = {
    "python": ".py",
    "javascript": ".js",
    "typescript": ".ts",
    "java": ".java",
    "cpp": ".cpp",
    "c": ".c",
    "csharp": ".cs",
    "go": ".go",
    "rust": ".rs",
    "php": ".php",
    "sql": ".sql",
}


def validate_language(language: Optional[str], filename: Optional[str] = None) -> str:
    """Validate and normalize programming language against supported languages."""
    if language and language.strip():
        normalized = language.strip().lower()
        if normalized == "auto":
            return "auto"
        if normalized not in SUPPORTED_LANGUAGES:
            raise AppException(
                message=(
                    f"Unsupported programming language '{language}'. "
                    f"Supported languages: {', '.join(sorted(SUPPORTED_LANGUAGES))}."
                ),
                status_code=status.HTTP_422_UNPROCESSABLE_CONTENT,
                code="UNSUPPORTED_LANGUAGE",
            )
        return normalized

    if filename:
        _, ext = os.path.splitext(filename.strip().lower())
        inferred = EXTENSION_TO_LANGUAGE.get(ext)
        if inferred:
            return inferred

    return "auto"


def sanitize_filename(filename: Optional[str], language: str) -> str:
    """Strip path segments and invalid characters from uploaded or submitted filenames."""
    base = os.path.basename((filename or "").strip())
    cleaned = re.sub(r"[^A-Za-z0-9._-]", "_", base)
    if not cleaned or cleaned in {".", ".."}:
        ext = LANGUAGE_DEFAULT_EXTENSION.get(language, ".txt")
        return f"submission{ext}"
    return cleaned[:160]


async def validate_uploaded_source_file(
    upload: UploadFile, requested_language: Optional[str] = None
) -> Tuple[str, str, str, int]:
    """
    Validate an uploaded source code file for extension, size, encoding, and content.
    Returns (source_code, sanitized_filename, resolved_language, size_bytes).
    """
    raw_name = (upload.filename or "").strip()
    if not raw_name:
        raise AppException(
            message="Uploaded file must include a filename.",
            status_code=status.HTTP_400_BAD_REQUEST,
            code="INVALID_UPLOAD_FILENAME",
        )

    _, ext = os.path.splitext(raw_name.lower())
    if ext not in EXTENSION_TO_LANGUAGE:
        raise AppException(
            message=(
                f"Unsupported file extension '{ext or '(none)'}'. "
                f"Allowed extensions: {', '.join(sorted(EXTENSION_TO_LANGUAGE.keys()))}."
            ),
            status_code=status.HTTP_400_BAD_REQUEST,
            code="UNSUPPORTED_FILE_TYPE",
        )

    raw_bytes = await upload.read()
    size_bytes = len(raw_bytes)
    if size_bytes == 0:
        raise AppException(
            message="Uploaded source file is empty.",
            status_code=status.HTTP_400_BAD_REQUEST,
            code="EMPTY_FILE_UPLOAD",
        )

    if size_bytes > MAX_FILE_SIZE_BYTES:
        raise AppException(
            message=f"Uploaded file exceeds maximum allowed size of {MAX_FILE_SIZE_BYTES // 1024} KB.",
            status_code=status.HTTP_413_REQUEST_ENTITY_TOO_LARGE,
            code="FILE_TOO_LARGE",
        )

    if b"\x00" in raw_bytes:
        raise AppException(
            message="Binary files are not permitted. Upload plain UTF-8 source code.",
            status_code=status.HTTP_400_BAD_REQUEST,
            code="BINARY_FILE_REJECTED",
        )

    try:
        source_code = raw_bytes.decode("utf-8")
    except UnicodeDecodeError as exc:
        raise AppException(
            message="Uploaded file must be valid UTF-8 encoded text.",
            status_code=status.HTTP_400_BAD_REQUEST,
            code="INVALID_FILE_ENCODING",
        ) from exc

    if not source_code.strip():
        raise AppException(
            message="Uploaded file contains only whitespace.",
            status_code=status.HTTP_400_BAD_REQUEST,
            code="EMPTY_SOURCE_CODE",
        )

    if len(source_code) > MAX_CODE_CHARS:
        raise AppException(
            message=f"Source code exceeds the {MAX_CODE_CHARS:,} character limit.",
            status_code=status.HTTP_413_REQUEST_ENTITY_TOO_LARGE,
            code="SOURCE_CODE_TOO_LONG",
        )

    resolved_language = validate_language(requested_language, raw_name)
    safe_name = sanitize_filename(raw_name, resolved_language)
    return source_code, safe_name, resolved_language, size_bytes


def validate_editor_source_code(source_code: str) -> str:
    """Validate inline editor source code payload."""
    if not source_code or not source_code.strip():
        raise AppException(
            message="Source code cannot be empty.",
            status_code=status.HTTP_422_UNPROCESSABLE_CONTENT,
            code="EMPTY_SOURCE_CODE",
        )
    if len(source_code) > MAX_CODE_CHARS:
        raise AppException(
            message=f"Source code exceeds the {MAX_CODE_CHARS:,} character limit.",
            status_code=status.HTTP_413_REQUEST_ENTITY_TOO_LARGE,
            code="SOURCE_CODE_TOO_LONG",
        )
    return source_code
