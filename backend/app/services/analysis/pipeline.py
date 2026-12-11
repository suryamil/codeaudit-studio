from typing import Any, Dict, Optional

from app.services.analysis.ai_analyzer import run_ai_contextual_analysis
from app.services.analysis.language_detector import detect_programming_language
from app.services.analysis.quality_scorer import calculate_quality_scores
from app.services.analysis.result_formatter import (
    format_analysis_result,
    merge_and_deduplicate_issues,
)
from app.services.analysis.security_analyzer import run_security_analysis
from app.services.analysis.static_analyzer import run_static_analysis


def execute_code_analysis_pipeline(
    *,
    source_code: str,
    filename: str,
    explicit_language: Optional[str] = None,
    auto_fix: bool = True,
) -> Dict[str, Any]:
    """
    End-to-end untrusted source code analysis pipeline:
    1. Language identification
    2. Deterministic AST / lexical static analysis (syntax, logic, unused vars, duplicates, complexity, perf)
    3. Static security vulnerability scan (CWE-mapped)
    4. Google Gemini AI contextual inspection & automated correction
    5. Deterministic rule-based quality scoring
    6. Structured result formatting
    """
    language_key = detect_programming_language(
        source_code=source_code,
        explicit_language=explicit_language,
        filename=filename,
    )

    static_result = run_static_analysis(source_code, language_key)
    static_metrics = static_result["metrics"]
    static_findings = static_result["findings"]

    security_findings = run_security_analysis(source_code, language_key)

    ai_result = run_ai_contextual_analysis(
        source_code=source_code,
        language=language_key,
        filename=filename,
        static_metrics=static_metrics,
        static_findings=static_findings,
        security_findings=security_findings,
        auto_fix=auto_fix,
    )

    ai_issue_dicts = [issue.model_dump() for issue in ai_result.issues]
    merged_issues = merge_and_deduplicate_issues(
        static_findings=static_findings,
        security_findings=security_findings,
        ai_issues=ai_issue_dicts,
    )

    scores = calculate_quality_scores(
        static_metrics=static_metrics,
        merged_issues=merged_issues,
    )

    formatted = format_analysis_result(
        language_key=language_key,
        static_metrics=static_metrics,
        scores=scores,
        merged_issues=merged_issues,
        recommendations=ai_result.recommendations,
        summary=ai_result.summary,
        corrected_code=ai_result.corrected_code,
    )
    formatted["model_used"] = getattr(ai_result, "model_used", "") or ""
    return formatted
