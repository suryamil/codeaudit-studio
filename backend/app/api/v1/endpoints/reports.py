from fastapi import APIRouter, Depends, HTTPException, Response, status
from sqlalchemy.orm import Session

from app.api.deps import get_current_user
from app.core.config import get_settings
from app.db.session import get_db
from app.models.analysis import AnalysisResult
from app.models.user import User
from app.schemas.analysis import (
    CorrectedCodeResponse,
    DetectedIssueResponse,
    QualityReportResponse,
)
from app.services.analysis.language_detector import format_language_display
from app.services.report_pdf import generate_analysis_pdf_bytes

router = APIRouter(prefix="/reports", tags=["Reports"])


def _get_authorized_analysis(
    analysis_id: int, current_user: User, db: Session
) -> AnalysisResult:
    analysis = db.get(AnalysisResult, analysis_id)
    if analysis is None:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Analysis report not found.",
        )
    if analysis.user_id != current_user.id:
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="You do not have permission to access this report.",
        )
    return analysis


@router.get("/{analysis_id}", response_model=QualityReportResponse)
def get_analysis_report(
    analysis_id: int,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> QualityReportResponse:
    """
    Return a comprehensive structured quality, bug, security, complexity, and correction
    report for the specified analysis ID (user-scoped).
    """
    settings = get_settings()
    analysis = _get_authorized_analysis(analysis_id, current_user, db)

    submission = analysis.submission
    all_bugs = [DetectedIssueResponse.model_validate(b) for b in analysis.bugs]
    security_issues = [b for b in all_bugs if b.category == "security"]
    non_security_bugs = [b for b in all_bugs if b.category != "security"]
    resolved_count = sum(1 for b in all_bugs if b.is_resolved)

    correction = analysis.correction
    correction_summary = (
        {
            "available": True,
            "is_applied": correction.is_applied,
            "summary": correction.explanation_summary,
            "modifications_count": len(correction.correction_notes_json or []),
            "verification": correction.verification_report_json or {},
        }
        if correction
        else {
            "available": False,
            "is_applied": False,
            "summary": "No automated correction was generated for this analysis.",
            "modifications_count": 0,
            "verification": {},
        }
    )

    return QualityReportResponse(
        project_name=settings.APP_NAME,
        report_id=analysis.id,
        analysis_id=analysis.id,
        generated_at=analysis.created_at,
        analysis_date=analysis.created_at,
        language=format_language_display(submission.language),
        original_filename=submission.filename,
        overall_quality_score=analysis.quality_score,
        submission={
            "submission_id": submission.id,
            "title": submission.title,
            "filename": submission.filename,
            "language": format_language_display(submission.language),
            "source_type": submission.source_type,
            "file_size_bytes": submission.file_size_bytes,
            "sha256_hash": submission.sha256_hash,
            "submitted_at": submission.created_at,
        },
        scores={
            "overall_quality": analysis.quality_score,
            "maintainability": analysis.maintainability_score,
            "security": analysis.security_score,
            "performance": analysis.performance_score,
            "readability": analysis.readability_score,
            "reliability": analysis.reliability_score,
        },
        complexity_and_metrics={
            "cyclomatic_complexity": analysis.cyclomatic_complexity,
            "lines_of_code": analysis.lines_of_code,
            **(analysis.static_metrics_json or {}),
        },
        issue_summary={
            "total_issues": analysis.bug_count,
            "resolved_issues": resolved_count,
            "critical": analysis.critical_count,
            "high": analysis.high_count,
            "medium": analysis.medium_count,
            "low": analysis.low_count,
            "status": analysis.status,
        },
        bugs=non_security_bugs,
        security_issues=security_issues,
        recommendations=analysis.recommendations_json or [],
        executive_summary=analysis.summary,
        correction_summary=correction_summary,
        automated_correction=(
            CorrectedCodeResponse.model_validate(correction)
            if correction
            else None
        ),
    )


@router.get("/{analysis_id}/pdf")
def download_analysis_report_pdf(
    analysis_id: int,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> Response:
    """Generate and stream a downloadable PDF report for an authorized user's analysis."""
    analysis = _get_authorized_analysis(analysis_id, current_user, db)
    pdf_bytes = generate_analysis_pdf_bytes(analysis)
    filename = f"codeaudit_report_{analysis.id}.pdf"
    return Response(
        content=pdf_bytes,
        media_type="application/pdf",
        headers={
            "Content-Disposition": f'attachment; filename="{filename}"',
            "Content-Length": str(len(pdf_bytes)),
        },
    )
