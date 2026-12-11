import httpx
import pytest
from fastapi.testclient import TestClient
from google.genai import errors as genai_errors
from sqlalchemy import create_engine
from sqlalchemy.orm import sessionmaker
from sqlalchemy.pool import StaticPool

import app.models  # noqa: F401
from app.db.base import Base
from app.db.session import get_db
from app.main import app
from app.services.analysis.ai_analyzer import (
    AIContextualAnalysis,
    AIDetectedIssue,
    GeminiCorrectionNote,
    GeminiCorrectionResult,
    _map_gemini_exception,
)
from app.services.analysis.language_detector import detect_programming_language
from app.services.analysis.quality_scorer import calculate_quality_scores
from app.services.analysis.security_analyzer import run_security_analysis
from app.services.analysis.static_analyzer import run_static_analysis
from app.services.correction.corrector import verify_corrected_code
from app.services.static_analyzer import analyze_static_metrics


@pytest.fixture()
def db_session_factory():
    """Create an isolated in-memory relational database for endpoint integration tests."""
    engine = create_engine(
        "sqlite:///:memory:",
        connect_args={"check_same_thread": False},
        poolclass=StaticPool,
    )
    Base.metadata.create_all(bind=engine)
    TestingSessionLocal = sessionmaker(autocommit=False, autoflush=False, bind=engine)
    yield TestingSessionLocal
    Base.metadata.drop_all(bind=engine)
    engine.dispose()


@pytest.fixture()
def client(db_session_factory, monkeypatch):
    def override_get_db():
        db = db_session_factory()
        try:
            yield db
        finally:
            db.close()

    app.dependency_overrides[get_db] = override_get_db

    def fake_ai_analysis(
        *,
        source_code,
        language,
        filename,
        static_metrics,
        static_findings,
        security_findings,
        auto_fix=True,
    ):
        return AIContextualAnalysis(
            summary="Contextual inspection identified division-by-zero risk and SQL injection.",
            recommendations=[
                "Use parameterized SQL queries instead of f-string interpolation.",
                "Guard division operations against empty result sets.",
            ],
            issues=[
                AIDetectedIssue(
                    severity="high",
                    category="bug",
                    line_start=7,
                    line_end=7,
                    title="Potential ZeroDivisionError on Empty Rows",
                    description="Divides total by len(rows) without checking if rows is empty.",
                    impact="Raises ZeroDivisionError when query returns zero rows.",
                    suggestion="Return 0.0 when len(rows) == 0.",
                    code_snippet="return total / len(rows)",
                    fixed_snippet="return total / len(rows) if rows else 0.0",
                    cwe_id="",
                ),
            ],
            corrected_code=(
                "def fetch_avg(cursor, uid):\n"
                '    cursor.execute("SELECT amount FROM orders WHERE user_id = ?", (uid,))\n'
                "    rows = cursor.fetchall()\n"
                "    total = sum(r[0] for r in rows)\n"
                "    return total / len(rows) if rows else 0.0\n"
            )
            if auto_fix
            else "",
        )

    def fake_correction(*, source_code, language, filename, known_issues=None):
        return GeminiCorrectionResult(
            corrected_code=(
                "# Repaired version\n"
                "def safe_divide(a: float, b: float) -> float:\n"
                "    if b == 0:\n"
                "        return 0.0\n"
                "    return a / b\n"
            ),
            explanation_summary="Added zero-division guard and explicit type annotations.",
            fixed_issue_titles=["Potential ZeroDivisionError on Empty Rows"],
            unfixed_issue_titles=[],
            correction_notes=[
                GeminiCorrectionNote(
                    line_range="2-3",
                    title="Guard zero denominator",
                    explanation="Prevents ZeroDivisionError when denominator is zero.",
                )
            ],
        )

    monkeypatch.setattr(
        "app.services.analysis.pipeline.run_ai_contextual_analysis", fake_ai_analysis
    )
    monkeypatch.setattr(
        "app.services.correction.corrector.run_ai_code_correction", fake_correction
    )

    with TestClient(app) as test_client:
        yield test_client

    app.dependency_overrides.clear()


def test_root_and_health_endpoints(client):
    root_res = client.get("/")
    assert root_res.status_code == 200
    assert root_res.json()["name"] == "CodeAudit Studio"

    health_res = client.get("/health")
    assert health_res.status_code == 200
    body = health_res.json()
    assert body["status"] in ("healthy", "degraded")
    assert "mysql" in body["services"]
    assert "gemini_ai" in body["services"]

    db_test_res = client.get("/health/db")
    assert db_test_res.status_code in (200, 503)
    assert "connected" in db_test_res.json()
    assert "tables" in db_test_res.json()


def test_language_detector():
    assert detect_programming_language("def foo(): pass", filename="app.py") == "python"
    assert detect_programming_language("const x: string = 'a';", explicit_language="auto") == "typescript"
    assert detect_programming_language("package main\nfunc main() {}", explicit_language="auto") == "go"


def test_static_and_security_analyzers_detect_all_required_categories():
    sample = """
def risky(user_id):
    unused_temp = 42
    api_key = "sk_live_secret_token_value_12345"
    cursor.execute(f"SELECT * FROM users WHERE id = '{user_id}'")
    for i in range(10):
        for j in range(10):
            x = i + j
    return x
    dead_code = 1

def dup_one(a):
    val = a + 1
    res = val * 2
    return res

def dup_two(a):
    val = a + 1
    res = val * 2
    return res
"""
    static_out = run_static_analysis(sample, "python")
    groups = {f["issue_group"] for f in static_out["findings"]}
    assert "unused_var" in groups
    assert "logic" in groups  # unreachable code
    assert "performance" in groups  # nested loop
    assert "duplicate_code" in groups

    sec_out = run_security_analysis(sample, "python")
    cwes = {f["cwe_id"] for f in sec_out}
    assert "CWE-89" in cwes
    assert "CWE-798" in cwes

    # Deterministic scoring consistency check
    s1 = calculate_quality_scores(
        static_metrics=static_out["metrics"],
        merged_issues=sec_out + static_out["findings"],
    )
    s2 = calculate_quality_scores(
        static_metrics=static_out["metrics"],
        merged_issues=sec_out + static_out["findings"],
    )
    assert s1["quality_score"] == s2["quality_score"]
    assert 0 <= s1["quality_score"] < 100


def test_static_analyzer_syntax_error():
    metrics = analyze_static_metrics("def broken(:\n    pass", "python")
    assert metrics["syntax_valid"] is False
    assert metrics["syntax_error"] is not None


def test_gemini_error_handling_mappings():
    timeout_err = _map_gemini_exception(httpx.ReadTimeout("timed out"))
    assert timeout_err.status_code == 504
    assert timeout_err.code == "GEMINI_TIMEOUT"

    net_err = _map_gemini_exception(httpx.ConnectError("DNS failed"))
    assert net_err.status_code == 503
    assert net_err.code == "GEMINI_NETWORK_ERROR"

    quota_err = _map_gemini_exception(
        genai_errors.APIError(429, {"error": {"message": "RESOURCE_EXHAUSTED quota"}})
    )
    assert quota_err.status_code == 429
    assert quota_err.code == "GEMINI_QUOTA_EXCEEDED"


def test_auth_middleware_blocks_unauthenticated_and_invalid_tokens(client):
    missing = client.get("/users/profile")
    assert missing.status_code == 401
    assert missing.json()["error"]["code"] == "AUTHENTICATION_REQUIRED"

    invalid = client.get(
        "/users/profile", headers={"Authorization": "Bearer not-a-valid-jwt"}
    )
    assert invalid.status_code == 401
    assert invalid.json()["error"]["code"] == "INVALID_OR_EXPIRED_TOKEN"


def test_full_end_to_end_analysis_workflow(client):
    # 1. Register & Login
    reg_res = client.post(
        "/auth/register",
        json={
            "full_name": "Priya Verma",
            "email": "priya@example.com",
            "password": "StrongPassword123",
        },
    )
    assert reg_res.status_code == 201
    assert client.post(
        "/auth/register",
        json={
            "full_name": "Priya Verma",
            "email": "priya@example.com",
            "password": "StrongPassword123",
        },
    ).status_code == 409

    login_res = client.post(
        "/auth/login",
        json={"email": "priya@example.com", "password": "StrongPassword123"},
    )
    assert login_res.status_code == 200
    headers = {"Authorization": f"Bearer {login_res.json()['access_token']}"}

    # 2. Profile
    assert client.get("/users/profile", headers=headers).status_code == 200

    # 3. File & language validation
    assert (
        client.post(
            "/code/analyze",
            headers=headers,
            json={
                "title": "Bad Lang",
                "filename": "app.xyz",
                "language": "cobol",
                "source_code": "DISPLAY 'HI'.",
            },
        ).status_code
        == 422
    )
    assert (
        client.post(
            "/code/analyze",
            headers=headers,
            files={"file": ("bad.exe", b"MZ...", "application/octet-stream")},
        ).status_code
        == 400
    )

    # 4. Run full analysis & verify structured response keys
    analyze_res = client.post(
        "/code/analyze",
        headers=headers,
        json={
            "title": "Orders Query Audit",
            "filename": "orders.py",
            "language": "python",
            "source_code": (
                "def fetch_avg(cursor, uid):\n"
                "    unused_flag = True\n"
                "    cursor.execute(f\"SELECT amount FROM orders WHERE user_id='{uid}'\")\n"
                "    rows = cursor.fetchall()\n"
                "    total = sum(r[0] for r in rows)\n"
                "    return total / len(rows)\n"
            ),
            "auto_fix": True,
        },
    )
    assert analyze_res.status_code == 201
    data = analyze_res.json()

    # Exact required top-level JSON structure checks
    for key in (
        "language",
        "quality_score",
        "bugs_detected",
        "security_issues",
        "code_smells",
        "complexity_analysis",
        "recommendations",
        "summary",
    ):
        assert key in data

    assert data["language"] == "Python"
    assert isinstance(data["quality_score"], float)
    assert len(data["security_issues"]) >= 1
    assert len(data["bugs_detected"]) >= 1
    assert len(data["code_smells"]) >= 1
    assert data["complexity_analysis"]["unused_symbols_count"] == 1
    assert len(data["recommendations"]) >= 1

    analysis_id = data["id"]

    # 5. File upload analysis with auto language detection
    upload_res = client.post(
        "/code/analyze",
        headers=headers,
        files={"file": ("helper.py", b"def ping():\n    return 'pong'\n", "text/plain")},
    )
    assert upload_res.status_code == 201
    assert upload_res.json()["language"] == "Python"

    # 6. Automated correction, history, report, overview, delete
    corr_res = client.post(
        "/code/correct",
        headers=headers,
        json={"analysis_id": analysis_id},
    )
    assert corr_res.status_code == 201
    corr_body = corr_res.json()
    assert corr_body["verification_report_json"]["syntax_valid"] is True
    assert corr_body["verification_report_json"]["diff"]["total_modified_lines"] > 0

    # Ensure original submission source code was NOT overwritten
    detail_after_fix = client.get(f"/analysis/{analysis_id}", headers=headers).json()
    assert "SELECT amount FROM orders WHERE user_id='{uid}'" in detail_after_fix["original_code"]

    assert client.get("/analysis/history?language=python", headers=headers).json()["total"] == 2
    assert client.get(f"/analysis/{analysis_id}", headers=headers).status_code == 200
    assert client.post(f"/analysis/{analysis_id}/apply-correction", headers=headers).status_code == 200

    # Verify JSON Report contains all required sections
    report_res = client.get(f"/reports/{analysis_id}", headers=headers)
    assert report_res.status_code == 200
    rep = report_res.json()
    assert rep["project_name"] == "CodeAudit Studio"
    assert rep["analysis_id"] == analysis_id
    assert rep["language"] == "Python"
    assert rep["original_filename"] == "orders.py"
    assert isinstance(rep["overall_quality_score"], float)
    assert len(rep["bugs"]) >= 1
    assert len(rep["security_issues"]) >= 1
    assert "cyclomatic_complexity" in rep["complexity_and_metrics"]
    assert len(rep["recommendations"]) >= 1
    assert rep["correction_summary"]["available"] is True
    assert "analysis_date" in rep

    # Verify PDF Report generation
    pdf_res = client.get(f"/reports/{analysis_id}/pdf", headers=headers)
    assert pdf_res.status_code == 200
    assert pdf_res.headers["content-type"] == "application/pdf"
    assert f"codeaudit_report_{analysis_id}.pdf" in pdf_res.headers["content-disposition"]
    assert pdf_res.content.startswith(b"%PDF-")
    assert len(pdf_res.content) > 1500

    # Verify user-level data access controls (User B cannot access User A's records)
    bob_reg = client.post(
        "/auth/register",
        json={
            "full_name": "Bob Reviewer",
            "email": "bob@example.com",
            "password": "StrongPassword456",
        },
    )
    assert bob_reg.status_code == 201
    bob_headers = {"Authorization": f"Bearer {bob_reg.json()['access_token']}"}

    assert client.get("/analysis/history", headers=bob_headers).json()["total"] == 0
    assert client.get(f"/analysis/{analysis_id}", headers=bob_headers).status_code == 403
    assert client.get(f"/reports/{analysis_id}", headers=bob_headers).status_code == 403
    assert client.get(f"/reports/{analysis_id}/pdf", headers=bob_headers).status_code == 403
    assert (
        client.post(
            "/code/correct",
            headers=bob_headers,
            json={"analysis_id": analysis_id},
        ).status_code
        == 403
    )
    assert (
        client.post(
            f"/analysis/{analysis_id}/apply-correction", headers=bob_headers
        ).status_code
        == 403
    )
    assert client.delete(f"/analysis/{analysis_id}", headers=bob_headers).status_code == 403

    assert client.get("/analysis/overview", headers=headers).json()["total_analyses"] == 2
    assert client.delete(f"/analysis/{analysis_id}", headers=headers).status_code == 204


def test_correction_verification_reports_syntax_failures_and_unresolved_issues():
    original = (
        "def run(cursor, uid):\n"
        "    cursor.execute(f\"SELECT * FROM users WHERE id='{uid}'\")\n"
    )
    issues = [
        {
            "title": "Potential SQL Injection via Dynamic Query Construction",
            "severity": "critical",
            "cwe_id": "CWE-89",
            "line_start": 2,
        }
    ]

    # Case 1: Corrected output still contains SQL injection -> partial_fix & unresolved reported honestly
    still_vulnerable = verify_corrected_code(
        original_code=original,
        corrected_code="def run(cursor, uid):\n    # added comment\n    cursor.execute(f\"SELECT * FROM users WHERE id='{uid}'\")\n",
        language_key="python",
        original_issues=issues,
        before_quality_score=75.0,
    )
    assert still_vulnerable["verification_status"] == "partial_fix"
    assert len(still_vulnerable["unresolved_issues"]) == 1
    assert len(still_vulnerable["remaining_findings"]) >= 1

    # Case 2: Corrected output has syntax error -> validation_failed
    broken_syntax = verify_corrected_code(
        original_code=original,
        corrected_code="def run(cursor, uid:\n    pass\n",
        language_key="python",
        original_issues=issues,
        before_quality_score=75.0,
    )
    assert broken_syntax["verification_status"] == "validation_failed"
    assert broken_syntax["syntax_valid"] is False
    assert len(broken_syntax["unresolved_issues"]) == 1


def test_cors_preflight_and_auto_language_detection_via_api(client):
    preflight = client.options(
        "/code/analyze",
        headers={
            "Origin": "http://127.0.0.1:5173",
            "Access-Control-Request-Method": "POST",
            "Access-Control-Request-Headers": "Authorization,Content-Type",
        },
    )
    assert preflight.status_code == 200
    assert preflight.headers.get("access-control-allow-origin") == "http://127.0.0.1:5173"

    reg = client.post(
        "/auth/register",
        json={
            "full_name": "Auto Detect User",
            "email": "auto@example.com",
            "password": "StrongPassword789",
        },
    )
    headers = {"Authorization": f"Bearer {reg.json()['access_token']}"}

    # Auto-detect TypeScript from code content when filename is generic .txt
    ts_res = client.post(
        "/code/analyze",
        headers=headers,
        json={
            "title": "Auto TS",
            "filename": "snippet.txt",
            "language": "auto",
            "source_code": "interface User { name: string; }\nconst active: boolean = true;\n",
        },
    )
    assert ts_res.status_code == 201
    assert ts_res.json()["language"] == "TypeScript"

    # Auto-detect Go via multipart file upload
    go_res = client.post(
        "/code/analyze",
        headers=headers,
        files={"file": ("main.go", b'package main\nfunc main() { println("hi") }\n', "text/plain")},
        data={"language": "auto", "title": "Go Upload"},
    )
    assert go_res.status_code == 201
    assert go_res.json()["language"] == "Go"
