from typing import Any, Dict, List

SEVERITY_PENALTY = {
    "critical": 20.0,
    "high": 12.0,
    "medium": 6.0,
    "low": 2.5,
    "info": 0.5,
}

DIMENSION_WEIGHTS = {
    "reliability": 0.25,
    "security": 0.25,
    "maintainability": 0.20,
    "performance": 0.15,
    "readability": 0.15,
}


def _clamp(value: float) -> float:
    return round(max(0.0, min(100.0, value)), 1)


def calculate_quality_scores(
    *,
    static_metrics: Dict[str, Any],
    merged_issues: List[Dict[str, Any]],
) -> Dict[str, Any]:
    """
    Calculate deterministic, rule-based quality scores from actual static metrics
    and merged static/security/AI findings.

    Scoring Rules (base 100.0 per dimension):
    1. Syntax Errors:
       - If `syntax_valid` is False: -30.0 reliability, -20.0 maintainability.
    2. Issue Penalties (by severity & category):
       - Critical (-20), High (-12), Medium (-6), Low (-2.5), Info (-0.5).
       - `security` issues deduct from Security (100% weight).
       - `bug` / `type_safety` issues deduct from Reliability (100% weight).
       - `performance` issues deduct from Performance (100% weight).
       - `code_smell` issues deduct from Maintainability (100% weight).
       - `style` issues deduct from Readability (100% weight).
    3. Structural Complexity & Hygiene Penalties:
       - Cyclomatic complexity > 10: -2.0 per point over 10 (capped at -20.0 maintainability).
       - Max nesting depth > 3: -4.0 per level over 3 (capped at -16.0 readability).
       - Duplicate blocks: -4.0 per block (capped at -16.0 maintainability).
       - Unused symbols: -2.0 per symbol (capped at -12.0 maintainability).
       - Long lines (>= 3 lines > 100 chars): -4.0 readability.
       - Large file (> 30 LOC) with < 5% comment ratio: -5.0 readability.
    4. Weighted Overall Quality Score:
       - 0.25 * reliability + 0.25 * security + 0.20 * maintainability
         + 0.15 * performance + 0.15 * readability
    """
    scores = {
        "reliability": 100.0,
        "security": 100.0,
        "maintainability": 100.0,
        "performance": 100.0,
        "readability": 100.0,
    }
    deductions: List[Dict[str, Any]] = []

    if static_metrics.get("syntax_valid") is False:
        scores["reliability"] -= 30.0
        scores["maintainability"] -= 20.0
        deductions.append(
            {
                "rule": "syntax_error",
                "impact": {"reliability": -30.0, "maintainability": -20.0},
                "reason": static_metrics.get("syntax_error") or "Invalid syntax",
            }
        )

    for issue in merged_issues:
        sev = str(issue.get("severity", "info")).lower()
        cat = str(issue.get("category", "code_smell")).lower()
        penalty = SEVERITY_PENALTY.get(sev, 1.0)

        if cat == "security":
            scores["security"] -= penalty
            dim = "security"
        elif cat in {"bug", "type_safety"}:
            scores["reliability"] -= penalty
            dim = "reliability"
        elif cat == "performance":
            scores["performance"] -= penalty
            dim = "performance"
        elif cat == "style":
            scores["readability"] -= penalty
            dim = "readability"
        else:
            scores["maintainability"] -= penalty
            dim = "maintainability"

        deductions.append(
            {
                "rule": f"issue:{cat}:{sev}",
                "impact": {dim: -penalty},
                "reason": issue.get("title", "Detected issue"),
            }
        )

    cc = int(static_metrics.get("cyclomatic_complexity", 1))
    if cc > 10:
        cc_penalty = min(20.0, (cc - 10) * 2.0)
        scores["maintainability"] -= cc_penalty
        deductions.append(
            {
                "rule": "high_cyclomatic_complexity",
                "impact": {"maintainability": -cc_penalty},
                "reason": f"Cyclomatic complexity is {cc} (> 10 threshold)",
            }
        )

    depth = int(static_metrics.get("max_nesting_depth", 0))
    if depth > 3:
        depth_penalty = min(16.0, (depth - 3) * 4.0)
        scores["readability"] -= depth_penalty
        deductions.append(
            {
                "rule": "deep_nesting",
                "impact": {"readability": -depth_penalty},
                "reason": f"Max nesting depth is {depth} (> 3 threshold)",
            }
        )

    dup_count = int(static_metrics.get("duplicate_blocks_count", 0))
    if dup_count > 0:
        dup_penalty = min(16.0, dup_count * 4.0)
        scores["maintainability"] -= dup_penalty
        deductions.append(
            {
                "rule": "duplicate_code",
                "impact": {"maintainability": -dup_penalty},
                "reason": f"{dup_count} duplicate code block(s) found",
            }
        )

    unused_count = int(static_metrics.get("unused_symbols_count", 0))
    if unused_count > 0:
        unused_penalty = min(12.0, unused_count * 2.0)
        scores["maintainability"] -= unused_penalty
        deductions.append(
            {
                "rule": "unused_variables",
                "impact": {"maintainability": -unused_penalty},
                "reason": f"{unused_count} unused local symbol(s) found",
            }
        )

    if int(static_metrics.get("long_lines_count", 0)) >= 3:
        scores["readability"] -= 4.0
        deductions.append(
            {
                "rule": "long_lines",
                "impact": {"readability": -4.0},
                "reason": "Multiple lines exceed 100 characters",
            }
        )

    loc = int(static_metrics.get("lines_of_code", 0))
    comment_ratio = float(static_metrics.get("comment_ratio_pct", 0.0))
    if loc > 30 and comment_ratio < 5.0:
        scores["readability"] -= 5.0
        deductions.append(
            {
                "rule": "low_documentation_density",
                "impact": {"readability": -5.0},
                "reason": f"Comment density is {comment_ratio}% on {loc} LOC",
            }
        )

    clamped = {dim: _clamp(val) for dim, val in scores.items()}
    overall = round(
        sum(clamped[dim] * weight for dim, weight in DIMENSION_WEIGHTS.items()),
        1,
    )

    return {
        "quality_score": overall,
        "maintainability_score": clamped["maintainability"],
        "security_score": clamped["security"],
        "performance_score": clamped["performance"],
        "readability_score": clamped["readability"],
        "reliability_score": clamped["reliability"],
        "scoring_rules_version": "1.0",
        "deductions": deductions,
    }
