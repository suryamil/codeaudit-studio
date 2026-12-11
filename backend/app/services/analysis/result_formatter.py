from typing import Any, Dict, List, Tuple

from app.services.analysis.language_detector import format_language_display

_SEVERITY_ORDER = {"critical": 0, "high": 1, "medium": 2, "low": 3, "info": 4}


def merge_and_deduplicate_issues(
    *,
    static_findings: List[Dict[str, Any]],
    security_findings: List[Dict[str, Any]],
    ai_issues: List[Dict[str, Any]],
) -> List[Dict[str, Any]]:
    """
    Merge deterministic static, security, and Gemini AI findings while removing
    near-duplicate issues targeting the same line and category.
    """
    merged: List[Dict[str, Any]] = []
    seen_keys: set[Tuple[str, int, str]] = set()

    def add_item(item: Dict[str, Any], source: str) -> None:
        line_start = max(1, int(item.get("line_start", 1)))
        line_end = max(line_start, int(item.get("line_end", line_start)))
        category = str(item.get("category", "bug")).lower()
        cwe = str(item.get("cwe_id", "") or "").upper()
        title_norm = str(item.get("title", "")).strip().lower()[:32]

        # Deduplicate by (category, line_start, cwe or title prefix)
        dedup_token = cwe if cwe else title_norm
        key = (category, line_start, dedup_token)
        if key in seen_keys:
            return
        # Also avoid duplicating static security hit if AI reports same line + security
        if category == "security" and any(
            k[0] == "security" and abs(k[1] - line_start) <= 1 for k in seen_keys
        ) and source == "ai":
            return

        seen_keys.add(key)
        merged.append(
            {
                "severity": str(item.get("severity", "medium")).lower(),
                "category": category,
                "issue_group": str(item.get("issue_group", category)),
                "line_start": line_start,
                "line_end": line_end,
                "title": str(item.get("title", "Code Issue"))[:200],
                "description": str(item.get("description", "")),
                "impact": str(item.get("impact", "")),
                "suggestion": str(item.get("suggestion", "")),
                "code_snippet": str(item.get("code_snippet", "") or ""),
                "fixed_snippet": str(item.get("fixed_snippet", "") or ""),
                "cwe_id": cwe,
                "source": source,
            }
        )

    # Priority: static security -> static AST/lexical -> Gemini AI contextual
    for item in security_findings:
        add_item(item, "security_scanner")
    for item in static_findings:
        add_item(item, "static_analyzer")
    for item in ai_issues:
        add_item(item, "gemini_ai")

    merged.sort(
        key=lambda x: (
            _SEVERITY_ORDER.get(x["severity"], 5),
            x["line_start"],
        )
    )
    return merged


def format_analysis_result(
    *,
    language_key: str,
    static_metrics: Dict[str, Any],
    scores: Dict[str, Any],
    merged_issues: List[Dict[str, Any]],
    recommendations: List[str],
    summary: str,
    corrected_code: str,
) -> Dict[str, Any]:
    """
    Format merged findings, deterministic scores, and complexity metrics into
    the structured analysis payload.
    """
    bugs_detected: List[Dict[str, Any]] = []
    security_issues: List[Dict[str, Any]] = []
    code_smells: List[Dict[str, Any]] = []

    for issue in merged_issues:
        cat = issue["category"]
        if cat == "security":
            security_issues.append(issue)
        elif cat in {"bug", "type_safety", "performance"}:
            bugs_detected.append(issue)
        else:
            code_smells.append(issue)

    complexity_analysis = {
        "cyclomatic_complexity": static_metrics.get("cyclomatic_complexity", 1),
        "max_nesting_depth": static_metrics.get("max_nesting_depth", 0),
        "lines_of_code": static_metrics.get("lines_of_code", 0),
        "total_lines": static_metrics.get("total_lines", 0),
        "comment_ratio_pct": static_metrics.get("comment_ratio_pct", 0.0),
        "function_count": static_metrics.get("function_count", 0),
        "class_count": static_metrics.get("class_count", 0),
        "syntax_valid": static_metrics.get("syntax_valid", True),
        "syntax_error": static_metrics.get("syntax_error"),
        "unused_symbols_count": static_metrics.get("unused_symbols_count", 0),
        "duplicate_blocks_count": static_metrics.get("duplicate_blocks_count", 0),
        "high_complexity_functions": static_metrics.get("high_complexity_functions", []),
        "scoring_rules_version": scores.get("scoring_rules_version", "1.0"),
        "scoring_deductions": scores.get("deductions", []),
    }

    clean_recs = [r.strip() for r in recommendations if r and r.strip()]
    if not clean_recs and merged_issues:
        clean_recs = [
            f"Line {item['line_start']}: {item['suggestion']}"
            for item in merged_issues[:5]
            if item.get("suggestion")
        ]

    return {
        "language": format_language_display(language_key),
        "language_key": language_key,
        "quality_score": scores["quality_score"],
        "dimension_scores": {
            "maintainability_score": scores["maintainability_score"],
            "security_score": scores["security_score"],
            "performance_score": scores["performance_score"],
            "readability_score": scores["readability_score"],
            "reliability_score": scores["reliability_score"],
        },
        "bugs_detected": bugs_detected,
        "security_issues": security_issues,
        "code_smells": code_smells,
        "all_issues": merged_issues,
        "complexity_analysis": complexity_analysis,
        "recommendations": clean_recs,
        "summary": summary.strip(),
        "corrected_code": corrected_code,
    }
