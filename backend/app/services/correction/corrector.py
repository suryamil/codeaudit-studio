from difflib import SequenceMatcher
from typing import Any, Dict, List, Optional

from fastapi import status

from app.core.exceptions import AIServiceError
from app.services.analysis.ai_analyzer import run_ai_code_correction
from app.services.analysis.language_detector import detect_programming_language
from app.services.analysis.quality_scorer import calculate_quality_scores
from app.services.analysis.security_analyzer import run_security_analysis
from app.services.analysis.static_analyzer import run_static_analysis
from app.services.validation import MAX_CODE_CHARS


def compute_modified_lines(original_code: str, corrected_code: str) -> Dict[str, Any]:
    """Compute exact 1-based modified line numbers and diff hunks between original and corrected code."""
    orig_lines = original_code.splitlines()
    corr_lines = corrected_code.splitlines()
    matcher = SequenceMatcher(None, orig_lines, corr_lines)

    modified_original_lines: List[int] = []
    modified_corrected_lines: List[int] = []
    hunks: List[Dict[str, Any]] = []

    for tag, i1, i2, j1, j2 in matcher.get_opcodes():
        if tag == "equal":
            continue
        if i2 > i1:
            modified_original_lines.extend(range(i1 + 1, i2 + 1))
        if j2 > j1:
            modified_corrected_lines.extend(range(j1 + 1, j2 + 1))
        hunks.append(
            {
                "operation": tag,
                "original_range": f"{i1 + 1}-{max(i1 + 1, i2)}" if i2 > i1 else None,
                "corrected_range": f"{j1 + 1}-{max(j1 + 1, j2)}" if j2 > j1 else None,
            }
        )

    return {
        "modified_original_lines": modified_original_lines,
        "modified_corrected_lines": modified_corrected_lines,
        "total_modified_lines": len(modified_corrected_lines),
        "hunks": hunks,
    }


def verify_corrected_code(
    *,
    original_code: str,
    corrected_code: str,
    language_key: str,
    original_issues: List[Dict[str, Any]],
    before_quality_score: Optional[float] = None,
    ai_unfixed_titles: Optional[List[str]] = None,
) -> Dict[str, Any]:
    """
    Validate generated corrected code, re-run static and security analysis on it,
    identify fixed vs unresolved issues honestly, and compute post-correction metrics.
    """
    if not corrected_code or not corrected_code.strip():
        raise AIServiceError(
            "Automated correction produced empty source code.",
            status_code=status.HTTP_502_BAD_GATEWAY,
            code="INVALID_CORRECTION_OUTPUT",
        )

    if len(corrected_code) > MAX_CODE_CHARS:
        raise AIServiceError(
            "Generated corrected code exceeds maximum allowed length.",
            status_code=status.HTTP_502_BAD_GATEWAY,
            code="CORRECTION_OUTPUT_TOO_LARGE",
        )

    static_out = run_static_analysis(corrected_code, language_key)
    post_metrics = static_out["metrics"]
    post_static_findings = static_out["findings"]
    post_security_findings = run_security_analysis(corrected_code, language_key)
    remaining_findings = post_security_findings + post_static_findings

    post_scores = calculate_quality_scores(
        static_metrics=post_metrics,
        merged_issues=remaining_findings,
    )

    diff_info = compute_modified_lines(original_code, corrected_code)
    code_changed = original_code.strip() != corrected_code.strip()

    remaining_cwes = {
        str(item.get("cwe_id", "")).upper()
        for item in remaining_findings
        if item.get("cwe_id")
    }
    remaining_titles = {
        str(item.get("title", "")).strip().lower() for item in remaining_findings
    }
    ai_unfixed_set = {t.strip().lower() for t in (ai_unfixed_titles or []) if t.strip()}

    fixed_issues: List[Dict[str, Any]] = []
    unresolved_issues: List[Dict[str, Any]] = []

    syntax_valid = bool(post_metrics.get("syntax_valid", True))

    for issue in original_issues:
        title = str(issue.get("title", "Issue"))
        title_lower = title.strip().lower()
        cwe = str(issue.get("cwe_id", "") or "").upper()

        if not syntax_valid:
            unresolved_issues.append(
                {
                    "title": title,
                    "severity": issue.get("severity", "medium"),
                    "line_start": issue.get("line_start", 1),
                    "reason": (
                        "Corrected output failed syntax validation: "
                        + str(post_metrics.get("syntax_error") or "Invalid syntax")
                    ),
                }
            )
            continue

        still_present = (cwe and cwe in remaining_cwes) or (title_lower in remaining_titles)
        marked_unfixed_by_ai = title_lower in ai_unfixed_set

        if still_present:
            unresolved_issues.append(
                {
                    "title": title,
                    "severity": issue.get("severity", "medium"),
                    "line_start": issue.get("line_start", 1),
                    "reason": "Still detected during post-correction static/security re-analysis.",
                }
            )
        elif marked_unfixed_by_ai or (not code_changed):
            unresolved_issues.append(
                {
                    "title": title,
                    "severity": issue.get("severity", "medium"),
                    "line_start": issue.get("line_start", 1),
                    "reason": (
                        "Reported by AI as requiring manual/external context."
                        if marked_unfixed_by_ai
                        else "Corrected output did not modify the original code."
                    ),
                }
            )
        else:
            fixed_issues.append(
                {
                    "title": title,
                    "severity": issue.get("severity", "medium"),
                    "line_start": issue.get("line_start", 1),
                    "verification": "No longer triggered by static/security re-analysis.",
                }
            )

    if not syntax_valid:
        verification_status = "validation_failed"
        verification_summary = (
            f"Validation failed: corrected output has a syntax error "
            f"({post_metrics.get('syntax_error')}). Review manually before applying."
        )
    elif len(remaining_findings) == 0 and len(unresolved_issues) == 0:
        verification_status = "verified_clean_static"
        verification_summary = (
            "Static and security re-analysis passed with 0 remaining static/CWE findings "
            "and valid syntax. Runtime unit tests were not executed on untrusted code."
        )
    else:
        verification_status = "partial_fix"
        verification_summary = (
            f"Static and security re-analysis completed: {len(fixed_issues)} original issue(s) resolved, "
            f"{len(unresolved_issues)} unresolved, and {len(remaining_findings)} remaining static/security "
            "finding(s) detected. Runtime tests were not executed."
        )

    return {
        "verification_status": verification_status,
        "verification_summary": verification_summary,
        "syntax_valid": syntax_valid,
        "syntax_error": post_metrics.get("syntax_error"),
        "before_quality_score": before_quality_score,
        "after_quality_score": post_scores["quality_score"],
        "after_dimension_scores": {
            "maintainability_score": post_scores["maintainability_score"],
            "security_score": post_scores["security_score"],
            "performance_score": post_scores["performance_score"],
            "readability_score": post_scores["readability_score"],
            "reliability_score": post_scores["reliability_score"],
        },
        "after_complexity": post_metrics.get("cyclomatic_complexity", 1),
        "fixed_issues": fixed_issues,
        "unresolved_issues": unresolved_issues,
        "remaining_findings": remaining_findings,
        "diff": diff_info,
    }


def execute_automated_correction(
    *,
    original_code: str,
    filename: str,
    explicit_language: Optional[str] = None,
    detected_issues: Optional[List[Dict[str, Any]]] = None,
    before_quality_score: Optional[float] = None,
) -> Dict[str, Any]:
    """
    Send original code and detected issues to Google Gemini API, generate corrected code
    with per-modification explanations, validate output, and re-run static/security analysis.
    """
    language_key = detect_programming_language(
        source_code=original_code,
        explicit_language=explicit_language,
        filename=filename,
    )
    issues_list = detected_issues or []

    ai_fix = run_ai_code_correction(
        source_code=original_code,
        language=language_key,
        filename=filename,
        known_issues=issues_list or None,
    )

    verification = verify_corrected_code(
        original_code=original_code,
        corrected_code=ai_fix.corrected_code,
        language_key=language_key,
        original_issues=issues_list,
        before_quality_score=before_quality_score,
        ai_unfixed_titles=ai_fix.unfixed_issue_titles,
    )

    return {
        "language_key": language_key,
        "corrected_code": ai_fix.corrected_code,
        "explanation_summary": ai_fix.explanation_summary,
        "correction_notes": [note.model_dump() for note in ai_fix.correction_notes],
        "verification_report": verification,
        "model_used": getattr(ai_fix, "model_used", "") or "",
    }
