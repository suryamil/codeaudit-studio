"""Compatibility wrapper delegating Gemini AI calls to `app.services.analysis.ai_analyzer`."""

from app.services.analysis.ai_analyzer import (
    AIContextualAnalysis as GeminiQualityReport,
    AIDetectedIssue as GeminiDetectedIssue,
    GeminiCorrectionNote,
    GeminiCorrectionResult,
    run_ai_code_correction as run_gemini_code_correction,
    run_ai_contextual_analysis as run_gemini_code_audit,
)

__all__ = [
    "GeminiDetectedIssue",
    "GeminiQualityReport",
    "GeminiCorrectionNote",
    "GeminiCorrectionResult",
    "run_gemini_code_audit",
    "run_gemini_code_correction",
]
