"""Compatibility wrapper delegating static analysis to `app.services.analysis.static_analyzer`."""

from typing import Any, Dict

from app.services.analysis.static_analyzer import run_static_analysis


def analyze_static_metrics(source_code: str, language: str) -> Dict[str, Any]:
    return run_static_analysis(source_code, language)["metrics"]
