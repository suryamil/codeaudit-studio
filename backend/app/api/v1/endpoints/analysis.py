from collections import Counter
from datetime import datetime, timezone
from typing import Optional

from fastapi import APIRouter, Depends, HTTPException, Query, status
from sqlalchemy import desc, func, select
from sqlalchemy.orm import Session

from app.api.deps import get_current_user
from app.api.v1.endpoints.code import serialize_analysis_response
from app.db.session import get_db
from app.models.analysis import AnalysisResult
from app.models.bug import DetectedBug
from app.models.history import AnalysisHistory
from app.models.submission import CodeSubmission
from app.models.user import User
from app.schemas.analysis import (
    CodeAnalysisListItem,
    CodeAnalysisResponse,
    DashboardOverviewResponse,
    DetectedIssueResponse,
    IssueStatusUpdateRequest,
    PaginatedAnalysesResponse,
)

router = APIRouter(prefix="/analysis", tags=["Analysis & History"])


def _to_list_item(analysis: AnalysisResult) -> CodeAnalysisListItem:
    sub = analysis.submission
    return CodeAnalysisListItem(
        id=analysis.id,
        submission_id=analysis.submission_id,
        title=sub.title,
        filename=sub.filename,
        language=sub.language,
        quality_score=analysis.quality_score,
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
        model_used=analysis.model_used,
        processing_time_ms=analysis.processing_time_ms,
        status=analysis.status,
        created_at=analysis.created_at,
    )


@router.get("/overview", response_model=DashboardOverviewResponse)
def get_dashboard_overview(
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> DashboardOverviewResponse:
    """Aggregate real code quality metrics, defect distributions, and trends for the dashboard."""
    analyses = list(
        db.scalars(
            select(AnalysisResult)
            .where(AnalysisResult.user_id == current_user.id)
            .order_by(desc(AnalysisResult.created_at))
        ).all()
    )

    total_analyses = len(analyses)
    if total_analyses == 0:
        return DashboardOverviewResponse(
            total_analyses=0,
            average_quality_score=0.0,
            average_security_score=0.0,
            total_issues_detected=0,
            resolved_issues_count=0,
            critical_and_high_count=0,
            average_complexity=0.0,
            severity_breakdown=[],
            category_breakdown=[],
            language_breakdown=[],
            quality_trend=[],
            recent_analyses=[],
        )

    avg_quality = round(sum(a.quality_score for a in analyses) / total_analyses, 1)
    avg_security = round(sum(a.security_score for a in analyses) / total_analyses, 1)
    avg_complexity = round(
        sum(a.cyclomatic_complexity for a in analyses) / total_analyses, 1
    )

    severity_counter: Counter[str] = Counter()
    category_counter: Counter[str] = Counter()
    language_stats: dict[str, dict[str, float | int]] = {}
    resolved_count = 0
    total_issues = 0

    for item in analyses:
        lang = item.submission.language
        lang_bucket = language_stats.setdefault(
            lang, {"count": 0, "score_sum": 0.0, "issues": 0}
        )
        lang_bucket["count"] += 1
        lang_bucket["score_sum"] += item.quality_score
        lang_bucket["issues"] += item.bug_count

        for bug in item.bugs:
            total_issues += 1
            severity_counter[bug.severity] += 1
            category_counter[bug.category] += 1
            if bug.is_resolved:
                resolved_count += 1

    severity_order = ["critical", "high", "medium", "low", "info"]
    severity_breakdown = [
        {"name": sev.capitalize(), "key": sev, "count": severity_counter.get(sev, 0)}
        for sev in severity_order
        if severity_counter.get(sev, 0) > 0
    ]

    category_breakdown = [
        {"name": cat.replace("_", " ").title(), "key": cat, "count": count}
        for cat, count in category_counter.most_common()
    ]

    language_breakdown = [
        {
            "language": lang,
            "analyses": int(stats["count"]),
            "avg_quality": round(float(stats["score_sum"]) / int(stats["count"]), 1),
            "issues": int(stats["issues"]),
        }
        for lang, stats in language_stats.items()
    ]

    trend_source = list(reversed(analyses[:12]))
    quality_trend = [
        {
            "id": a.id,
            "label": (
                a.submission.filename
                if len(a.submission.filename) <= 16
                else f"{a.submission.filename[:13]}..."
            ),
            "quality": a.quality_score,
            "security": a.security_score,
            "maintainability": a.maintainability_score,
            "bugs": a.bug_count,
            "date": a.created_at.strftime("%b %d"),
        }
        for a in trend_source
    ]

    return DashboardOverviewResponse(
        total_analyses=total_analyses,
        average_quality_score=avg_quality,
        average_security_score=avg_security,
        total_issues_detected=total_issues,
        resolved_issues_count=resolved_count,
        critical_and_high_count=severity_counter.get("critical", 0)
        + severity_counter.get("high", 0),
        average_complexity=avg_complexity,
        severity_breakdown=severity_breakdown,
        category_breakdown=category_breakdown,
        language_breakdown=language_breakdown,
        quality_trend=quality_trend,
        recent_analyses=[_to_list_item(a) for a in analyses[:6]],
    )


@router.get("/history", response_model=PaginatedAnalysesResponse)
def list_analysis_history(
    page: int = Query(default=1, ge=1),
    page_size: int = Query(default=10, ge=1, le=50),
    language: Optional[str] = Query(default=None),
    search: Optional[str] = Query(default=None),
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> PaginatedAnalysesResponse:
    """List paginated analysis history for the authenticated user."""
    filters = [AnalysisResult.user_id == current_user.id]
    if language:
        filters.append(CodeSubmission.language == language.strip().lower())
    if search:
        term = f"%{search.strip()}%"
        filters.append(
            (CodeSubmission.title.ilike(term)) | (CodeSubmission.filename.ilike(term))
        )

    total = (
        db.scalar(
            select(func.count(AnalysisResult.id))
            .join(CodeSubmission, AnalysisResult.submission_id == CodeSubmission.id)
            .where(*filters)
        )
        or 0
    )

    rows = db.scalars(
        select(AnalysisResult)
        .join(CodeSubmission, AnalysisResult.submission_id == CodeSubmission.id)
        .where(*filters)
        .order_by(desc(AnalysisResult.created_at))
        .offset((page - 1) * page_size)
        .limit(page_size)
    ).all()

    return PaginatedAnalysesResponse(
        items=[_to_list_item(row) for row in rows],
        total=int(total),
        page=page,
        page_size=page_size,
    )


def _get_owned_analysis(
    analysis_id: int, current_user: User, db: Session
) -> AnalysisResult:
    analysis = db.get(AnalysisResult, analysis_id)
    if analysis is None:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Code analysis result not found.",
        )
    if analysis.user_id != current_user.id:
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="You do not have permission to access this analysis.",
        )
    return analysis


@router.get("/{analysis_id}", response_model=CodeAnalysisResponse)
def get_analysis_detail(
    analysis_id: int,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> CodeAnalysisResponse:
    """Retrieve full code analysis details, detected bugs, and automated correction."""
    analysis = _get_owned_analysis(analysis_id, current_user, db)
    return serialize_analysis_response(analysis, analysis.submission, analysis.correction)


@router.patch("/{analysis_id}/issues/{issue_id}", response_model=DetectedIssueResponse)
def update_issue_status(
    analysis_id: int,
    issue_id: int,
    payload: IssueStatusUpdateRequest,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> DetectedIssueResponse:
    """Mark a detected bug/issue as resolved or unresolved."""
    _get_owned_analysis(analysis_id, current_user, db)

    bug = db.get(DetectedBug, issue_id)
    if bug is None or bug.analysis_id != analysis_id:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Detected bug not found.",
        )

    bug.is_resolved = payload.is_resolved
    db.add(bug)
    db.commit()
    db.refresh(bug)
    return DetectedIssueResponse.model_validate(bug)


@router.post("/{analysis_id}/apply-correction", response_model=CodeAnalysisResponse)
def apply_correction(
    analysis_id: int,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> CodeAnalysisResponse:
    """
    Mark verified-fixed issues as resolved without overwriting original submission source code.
    Issues reported as unresolved by post-correction static/security re-analysis stay unresolved.
    """
    analysis = _get_owned_analysis(analysis_id, current_user, db)

    correction = analysis.correction
    if correction is None or not correction.corrected_code:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="No automated correction is available for this analysis.",
        )

    verification = correction.verification_report_json or {}
    if verification.get("syntax_valid") is False:
        raise HTTPException(
            status_code=status.HTTP_422_UNPROCESSABLE_CONTENT,
            detail="Cannot apply correction because the generated code failed syntax validation.",
        )

    unresolved_titles = {
        str(item.get("title", "")).strip().lower()
        for item in verification.get("unresolved_issues", [])
    }

    for bug in analysis.bugs:
        if bug.title.strip().lower() not in unresolved_titles:
            bug.is_resolved = True

    has_unresolved = len(unresolved_titles) > 0 or len(
        verification.get("remaining_findings", [])
    ) > 0
    analysis.status = "partially_corrected" if has_unresolved else "corrected"
    correction.is_applied = True
    correction.applied_at = datetime.now(timezone.utc)

    db.add(
        AnalysisHistory(
            user_id=current_user.id,
            submission_id=analysis.submission_id,
            analysis_id=analysis.id,
            action_type="apply_correction",
            title=analysis.submission.title,
            filename=analysis.submission.filename,
            language=analysis.submission.language,
            quality_score=analysis.quality_score,
            bug_count=analysis.bug_count,
        )
    )

    db.add(analysis)
    db.add(correction)
    db.commit()
    db.refresh(analysis)
    return serialize_analysis_response(analysis, analysis.submission, analysis.correction)


@router.delete("/{analysis_id}", status_code=status.HTTP_204_NO_CONTENT)
def delete_analysis(
    analysis_id: int,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> None:
    """Delete an analysis record and its associated submission/history."""
    analysis = _get_owned_analysis(analysis_id, current_user, db)
    submission = analysis.submission
    db.delete(analysis)
    if submission is not None and len(submission.analyses) <= 1:
        db.delete(submission)
    db.commit()
