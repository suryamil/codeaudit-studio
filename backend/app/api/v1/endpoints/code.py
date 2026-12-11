from collections import Counter
import hashlib
import time
from typing import Any, Dict, List, Optional, Tuple

from fastapi import APIRouter, Depends, HTTPException, Request, UploadFile, status
from sqlalchemy.orm import Session

from app.api.deps import get_current_user
from app.core.config import get_settings
from app.core.exceptions import AppException
from app.db.session import get_db
from app.models.analysis import AnalysisResult
from app.models.bug import DetectedBug
from app.models.correction import CorrectedCode
from app.models.history import AnalysisHistory
from app.models.submission import CodeSubmission
from app.models.user import User
from app.schemas.analysis import (
    AnalyzeCodeRequest,
    CodeAnalysisResponse,
    CorrectCodeRequest,
    CorrectedCodeResponse,
    DetectedIssueResponse,
)
from app.services.analysis.language_detector import format_language_display
from app.services.analysis.pipeline import execute_code_analysis_pipeline
from app.services.correction.corrector import (
    execute_automated_correction,
    verify_corrected_code,
)
from app.services.validation import (
    sanitize_filename,
    validate_editor_source_code,
    validate_language,
    validate_uploaded_source_file,
)

router = APIRouter(prefix="/code", tags=["Code Analysis & Correction"])


def serialize_analysis_response(
    analysis: AnalysisResult,
    submission: CodeSubmission,
    correction: Optional[CorrectedCode] = None,
) -> CodeAnalysisResponse:
    """Assemble the unified CodeAnalysisResponse from normalized database records."""
    all_issues = [DetectedIssueResponse.model_validate(b) for b in analysis.bugs]
    security_issues = [item for item in all_issues if item.category == "security"]
    bugs_detected = [
        item
        for item in all_issues
        if item.category in {"bug", "type_safety", "performance"}
    ]
    code_smells = [
        item for item in all_issues if item.category in {"code_smell", "style"}
    ]
    metrics = analysis.static_metrics_json or {}

    return CodeAnalysisResponse(
        id=analysis.id,
        submission_id=submission.id,
        user_id=analysis.user_id,
        title=submission.title,
        filename=submission.filename,
        language=format_language_display(submission.language),
        quality_score=analysis.quality_score,
        bugs_detected=bugs_detected,
        security_issues=security_issues,
        code_smells=code_smells,
        complexity_analysis={
            "cyclomatic_complexity": analysis.cyclomatic_complexity,
            "lines_of_code": analysis.lines_of_code,
            **metrics,
        },
        recommendations=analysis.recommendations_json or [],
        summary=analysis.summary,
        original_code=submission.source_code,
        corrected_code=correction.corrected_code if correction else None,
        maintainability_score=analysis.maintainability_score,
        security_score=analysis.security_score,
        performance_score=analysis.performance_score,
        readability_score=analysis.readability_score,
        reliability_score=analysis.reliability_score,
        cyclomatic_complexity=analysis.cyclomatic_complexity,
        lines_of_code=analysis.lines_of_code,
        bug_count=analysis.bug_count,
        critical_count=analysis.critical_count,
        high_count=analysis.high_count,
        medium_count=analysis.medium_count,
        low_count=analysis.low_count,
        static_metrics_json=metrics,
        model_used=analysis.model_used,
        processing_time_ms=analysis.processing_time_ms,
        status=analysis.status,
        created_at=analysis.created_at,
        issues=all_issues,
        correction_notes=(correction.correction_notes_json if correction else []),
        correction_verification=(
            correction.verification_report_json if correction else {}
        ),
    )


async def _extract_code_payload(
    request: Request, *, require_code_when_no_analysis: bool = True
) -> Tuple[str, str, str, str, int, bool, Optional[int], str]:
    """
    Parse either JSON or multipart/form-data (with UploadFile) for /code/analyze and /code/correct.
    Returns (source_code, filename, language, title, size_bytes, auto_fix, analysis_id, source_type).
    """
    content_type = (request.headers.get("content-type") or "").lower()

    if "multipart/form-data" in content_type:
        form = await request.form()
        upload = form.get("file")
        req_language = form.get("language")
        req_title = form.get("title")
        req_filename = form.get("filename")
        auto_fix_raw = str(form.get("auto_fix", "true")).lower()
        auto_fix = auto_fix_raw not in {"false", "0", "no"}
        analysis_id_raw = form.get("analysis_id")
        analysis_id = int(analysis_id_raw) if analysis_id_raw else None

        if isinstance(upload, UploadFile) or (
            upload is not None and hasattr(upload, "filename") and hasattr(upload, "read")
        ):
            source_code, safe_name, resolved_lang, size_bytes = (
                await validate_uploaded_source_file(
                    upload, str(req_language) if req_language else None
                )
            )
            title = (
                str(req_title).strip()
                if req_title and str(req_title).strip()
                else f"{safe_name} Audit"
            )
            return (
                source_code,
                safe_name,
                resolved_lang,
                title[:200],
                size_bytes,
                auto_fix,
                analysis_id,
                "upload",
            )

        inline_code = str(form.get("source_code") or "")
        if inline_code:
            validated_code = validate_editor_source_code(inline_code)
            resolved_lang = validate_language(
                str(req_language) if req_language else None,
                str(req_filename) if req_filename else None,
            )
            safe_name = sanitize_filename(
                str(req_filename) if req_filename else None, resolved_lang
            )
            title = (
                str(req_title).strip()
                if req_title and str(req_title).strip()
                else f"{safe_name} Audit"
            )
            return (
                validated_code,
                safe_name,
                resolved_lang,
                title[:200],
                len(validated_code.encode("utf-8")),
                auto_fix,
                analysis_id,
                "editor",
            )

        if require_code_when_no_analysis or analysis_id is None:
            raise AppException(
                message="Provide either a source code file upload (`file`) or `source_code` text.",
                status_code=status.HTTP_400_BAD_REQUEST,
                code="MISSING_SOURCE_CODE",
            )
        return "", "", "auto", "Code Correction", 0, auto_fix, analysis_id, "editor"

    try:
        raw_json: Dict[str, Any] = await request.json()
    except Exception as exc:
        raise AppException(
            message="Request body must be valid JSON or multipart/form-data.",
            status_code=status.HTTP_400_BAD_REQUEST,
            code="INVALID_REQUEST_BODY",
        ) from exc

    if require_code_when_no_analysis:
        req = AnalyzeCodeRequest.model_validate(raw_json)
        validated_code = validate_editor_source_code(req.source_code)
        resolved_lang = validate_language(req.language, req.filename)
        safe_name = sanitize_filename(req.filename, resolved_lang)
        return (
            validated_code,
            safe_name,
            resolved_lang,
            req.title.strip(),
            len(validated_code.encode("utf-8")),
            req.auto_fix,
            None,
            "editor",
        )

    corr_req = CorrectCodeRequest.model_validate(raw_json)
    if corr_req.analysis_id is not None and not corr_req.source_code:
        return (
            "",
            corr_req.filename,
            corr_req.language,
            (corr_req.title or "Code Correction").strip(),
            0,
            True,
            corr_req.analysis_id,
            "editor",
        )

    validated_code = validate_editor_source_code(corr_req.source_code or "")
    resolved_lang = validate_language(corr_req.language, corr_req.filename)
    safe_name = sanitize_filename(corr_req.filename, resolved_lang)
    return (
        validated_code,
        safe_name,
        resolved_lang,
        (corr_req.title or f"{safe_name} Correction").strip(),
        len(validated_code.encode("utf-8")),
        True,
        corr_req.analysis_id,
        "editor",
    )


@router.post(
    "/analyze",
    response_model=CodeAnalysisResponse,
    status_code=status.HTTP_201_CREATED,
)
async def analyze_code(
    request: Request,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> CodeAnalysisResponse:
    """
    Execute the modular untrusted code analysis pipeline:
    language detection -> static AST/lexical analysis -> security scan ->
    Google Gemini contextual analysis -> deterministic rule-based scoring -> persistence.
    """
    settings = get_settings()
    (
        source_code,
        filename,
        language,
        title,
        size_bytes,
        auto_fix,
        _,
        source_type,
    ) = await _extract_code_payload(request, require_code_when_no_analysis=True)

    started = time.perf_counter()
    result = execute_code_analysis_pipeline(
        source_code=source_code,
        filename=filename,
        explicit_language=None if language == "auto" else language,
        auto_fix=auto_fix,
    )
    elapsed_ms = int((time.perf_counter() - started) * 1000)

    resolved_lang_key = result["language_key"]
    dim_scores = result["dimension_scores"]
    complexity = result["complexity_analysis"]
    all_issues = result["all_issues"]

    code_hash = hashlib.sha256(source_code.encode("utf-8")).hexdigest()
    submission = CodeSubmission(
        user_id=current_user.id,
        title=title,
        filename=filename,
        language=resolved_lang_key,
        source_code=source_code,
        source_type=source_type,
        file_size_bytes=size_bytes,
        sha256_hash=code_hash,
    )
    db.add(submission)
    db.flush()

    severity_counts = Counter(issue["severity"] for issue in all_issues)
    analysis = AnalysisResult(
        submission_id=submission.id,
        user_id=current_user.id,
        quality_score=result["quality_score"],
        maintainability_score=dim_scores["maintainability_score"],
        security_score=dim_scores["security_score"],
        performance_score=dim_scores["performance_score"],
        readability_score=dim_scores["readability_score"],
        reliability_score=dim_scores["reliability_score"],
        cyclomatic_complexity=int(complexity.get("cyclomatic_complexity", 1)),
        lines_of_code=int(complexity.get("lines_of_code", 0)),
        bug_count=len(all_issues),
        critical_count=severity_counts.get("critical", 0),
        high_count=severity_counts.get("high", 0),
        medium_count=severity_counts.get("medium", 0),
        low_count=severity_counts.get("low", 0) + severity_counts.get("info", 0),
        summary=result["summary"],
        recommendations_json=result["recommendations"],
        static_metrics_json=complexity,
        model_used=result.get("model_used") or settings.GEMINI_MODEL,
        processing_time_ms=elapsed_ms,
        status="completed",
    )
    db.add(analysis)
    db.flush()

    correction_notes: List[Dict[str, Any]] = []
    for issue in all_issues:
        line_start = max(1, int(issue["line_start"]))
        line_end = max(line_start, int(issue["line_end"]))
        db.add(
            DetectedBug(
                analysis_id=analysis.id,
                severity=issue["severity"],
                category=issue["category"],
                line_start=line_start,
                line_end=line_end,
                title=issue["title"][:200],
                description=issue["description"],
                impact=issue["impact"],
                suggestion=issue["suggestion"],
                code_snippet=issue.get("code_snippet") or None,
                fixed_snippet=issue.get("fixed_snippet") or None,
                cwe_id=issue.get("cwe_id") or None,
                is_resolved=False,
            )
        )
        correction_notes.append(
            {
                "line_range": (
                    f"{line_start}"
                    if line_start == line_end
                    else f"{line_start}-{line_end}"
                ),
                "title": issue["title"][:200],
                "explanation": issue["suggestion"],
            }
        )

    correction_record: Optional[CorrectedCode] = None
    if auto_fix and result["corrected_code"]:
        verification_report = verify_corrected_code(
            original_code=source_code,
            corrected_code=result["corrected_code"],
            language_key=resolved_lang_key,
            original_issues=all_issues,
            before_quality_score=analysis.quality_score,
        )
        correction_record = CorrectedCode(
            submission_id=submission.id,
            analysis_id=analysis.id,
            user_id=current_user.id,
            original_code=source_code,
            corrected_code=result["corrected_code"],
            explanation_summary=result["summary"],
            correction_notes_json=correction_notes,
            verification_report_json=verification_report,
            model_used=settings.GEMINI_MODEL,
            is_applied=False,
        )
        db.add(correction_record)

    db.add(
        AnalysisHistory(
            user_id=current_user.id,
            submission_id=submission.id,
            analysis_id=analysis.id,
            action_type="analyze",
            title=submission.title,
            filename=submission.filename,
            language=submission.language,
            quality_score=analysis.quality_score,
            bug_count=analysis.bug_count,
        )
    )

    db.commit()
    db.refresh(submission)
    db.refresh(analysis)
    if correction_record is not None:
        db.refresh(correction_record)

    return serialize_analysis_response(analysis, submission, correction_record)


@router.post(
    "/correct",
    response_model=CorrectedCodeResponse,
    status_code=status.HTTP_201_CREATED,
)
async def correct_code(
    request: Request,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> CorrectedCodeResponse:
    """
    Generate automated source code correction for either an existing `analysis_id`
    or newly submitted/uploaded source code, persisting the result in `corrected_codes`.
    """
    settings = get_settings()
    (
        source_code,
        filename,
        language,
        title,
        size_bytes,
        _,
        analysis_id,
        source_type,
    ) = await _extract_code_payload(request, require_code_when_no_analysis=False)

    known_issues: List[Dict[str, Any]] = []
    submission: CodeSubmission
    analysis: Optional[AnalysisResult] = None

    if analysis_id is not None:
        analysis = db.get(AnalysisResult, analysis_id)
        if analysis is None:
            raise HTTPException(
                status_code=status.HTTP_404_NOT_FOUND,
                detail="Referenced analysis result not found.",
            )
        if analysis.user_id != current_user.id:
            raise HTTPException(
                status_code=status.HTTP_403_FORBIDDEN,
                detail="You do not have permission to modify this analysis.",
            )
        submission = analysis.submission
        source_code = submission.source_code
        filename = submission.filename
        language = submission.language
        known_issues = [
            {
                "line_start": b.line_start,
                "line_end": b.line_end,
                "severity": b.severity,
                "category": b.category,
                "cwe_id": b.cwe_id or "",
                "title": b.title,
                "suggestion": b.suggestion,
            }
            for b in analysis.bugs
        ]
    else:
        resolved_lang = validate_language(
            None if language == "auto" else language, filename
        )
        language = resolved_lang
        code_hash = hashlib.sha256(source_code.encode("utf-8")).hexdigest()
        submission = CodeSubmission(
            user_id=current_user.id,
            title=title,
            filename=filename,
            language=language,
            source_code=source_code,
            source_type=source_type,
            file_size_bytes=size_bytes,
            sha256_hash=code_hash,
        )
        db.add(submission)
        db.flush()

    correction_bundle = execute_automated_correction(
        original_code=source_code,
        filename=filename,
        explicit_language=None if language == "auto" else language,
        detected_issues=known_issues,
        before_quality_score=analysis.quality_score if analysis else None,
    )

    notes_dicts = correction_bundle["correction_notes"]
    verification_report = correction_bundle["verification_report"]

    if analysis is not None and analysis.correction is not None:
        correction_record = analysis.correction
        correction_record.corrected_code = correction_bundle["corrected_code"]
        correction_record.explanation_summary = correction_bundle["explanation_summary"]
        correction_record.correction_notes_json = notes_dicts
        correction_record.verification_report_json = verification_report
        correction_record.model_used = correction_bundle.get("model_used") or settings.GEMINI_MODEL
        correction_record.is_applied = False
        correction_record.applied_at = None
        db.add(correction_record)
    else:
        correction_record = CorrectedCode(
            submission_id=submission.id,
            analysis_id=analysis.id if analysis else None,
            user_id=current_user.id,
            original_code=source_code,
            corrected_code=correction_bundle["corrected_code"],
            explanation_summary=correction_bundle["explanation_summary"],
            correction_notes_json=notes_dicts,
            verification_report_json=verification_report,
            model_used=correction_bundle.get("model_used") or settings.GEMINI_MODEL,
            is_applied=False,
        )
        db.add(correction_record)

    db.add(
        AnalysisHistory(
            user_id=current_user.id,
            submission_id=submission.id,
            analysis_id=analysis.id if analysis else None,
            action_type="correct",
            title=submission.title,
            filename=submission.filename,
            language=submission.language,
            quality_score=analysis.quality_score if analysis else 0.0,
            bug_count=analysis.bug_count if analysis else len(notes_dicts),
        )
    )

    db.commit()
    db.refresh(correction_record)
    return CorrectedCodeResponse.model_validate(correction_record)
