from datetime import datetime
from typing import Any, Dict, List, Literal, Optional

from pydantic import BaseModel, ConfigDict, Field

SupportedLanguage = Literal[
    "python",
    "javascript",
    "typescript",
    "java",
    "cpp",
    "c",
    "csharp",
    "go",
    "rust",
    "php",
    "sql",
]


class AnalyzeCodeRequest(BaseModel):
    title: str = Field(default="Untitled Code Audit", min_length=1, max_length=200)
    filename: str = Field(default="main.py", min_length=1, max_length=160)
    language: str = "python"
    source_code: str = Field(..., min_length=1, max_length=100000)
    auto_fix: bool = True


class CorrectCodeRequest(BaseModel):
    analysis_id: Optional[int] = None
    title: Optional[str] = Field(default=None, max_length=200)
    filename: str = Field(default="main.py", min_length=1, max_length=160)
    language: str = "python"
    source_code: Optional[str] = Field(default=None, max_length=100000)
    issues: Optional[List[Dict[str, Any]]] = None


class DetectedIssueResponse(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: int
    severity: str
    category: str
    line_start: int
    line_end: int
    title: str
    description: str
    impact: str
    suggestion: str
    code_snippet: Optional[str] = None
    fixed_snippet: Optional[str] = None
    cwe_id: Optional[str] = None
    is_resolved: bool


class IssueStatusUpdateRequest(BaseModel):
    is_resolved: bool


class CorrectionNote(BaseModel):
    line_range: str
    title: str
    explanation: str


class CorrectedCodeResponse(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: int
    submission_id: int
    analysis_id: Optional[int] = None
    original_code: str
    corrected_code: str
    explanation_summary: str
    correction_notes_json: List[Dict[str, Any]] = []
    verification_report_json: Dict[str, Any] = {}
    model_used: str
    is_applied: bool
    applied_at: Optional[datetime] = None
    created_at: datetime


class CodeAnalysisResponse(BaseModel):
    """Unified structured analysis response combining required JSON contract and DB/UI fields."""

    id: int
    submission_id: int
    user_id: int
    title: str
    filename: str
    language: str
    quality_score: float
    bugs_detected: List[DetectedIssueResponse] = []
    security_issues: List[DetectedIssueResponse] = []
    code_smells: List[DetectedIssueResponse] = []
    complexity_analysis: Dict[str, Any] = {}
    recommendations: List[str] = []
    summary: str
    original_code: str
    corrected_code: Optional[str] = None
    maintainability_score: float
    security_score: float
    performance_score: float
    readability_score: float
    reliability_score: float
    cyclomatic_complexity: int
    lines_of_code: int
    bug_count: int
    critical_count: int
    high_count: int
    medium_count: int
    low_count: int
    static_metrics_json: Dict[str, Any]
    model_used: str
    processing_time_ms: int
    status: str
    created_at: datetime
    issues: List[DetectedIssueResponse] = []
    correction_notes: List[Dict[str, Any]] = []
    correction_verification: Dict[str, Any] = {}


class CodeAnalysisListItem(BaseModel):
    id: int
    submission_id: int
    title: str
    filename: str
    language: str
    quality_score: float
    maintainability_score: float
    security_score: float
    performance_score: float
    readability_score: float
    reliability_score: float
    cyclomatic_complexity: int
    lines_of_code: int
    bug_count: int
    critical_count: int
    high_count: int
    medium_count: int
    low_count: int
    model_used: str
    processing_time_ms: int
    status: str
    created_at: datetime


class PaginatedAnalysesResponse(BaseModel):
    items: List[CodeAnalysisListItem]
    total: int
    page: int
    page_size: int


class DashboardOverviewResponse(BaseModel):
    total_analyses: int
    average_quality_score: float
    average_security_score: float
    total_issues_detected: int
    resolved_issues_count: int
    critical_and_high_count: int
    average_complexity: float
    severity_breakdown: List[Dict[str, Any]]
    category_breakdown: List[Dict[str, Any]]
    language_breakdown: List[Dict[str, Any]]
    quality_trend: List[Dict[str, Any]]
    recent_analyses: List[CodeAnalysisListItem]


class QualityReportResponse(BaseModel):
    """Structured report payload for GET /reports/{id}."""

    project_name: str
    report_id: int
    analysis_id: int
    generated_at: datetime
    analysis_date: datetime
    language: str
    original_filename: str
    overall_quality_score: float
    submission: Dict[str, Any]
    scores: Dict[str, float]
    complexity_and_metrics: Dict[str, Any]
    issue_summary: Dict[str, Any]
    bugs: List[DetectedIssueResponse]
    security_issues: List[DetectedIssueResponse]
    recommendations: List[str]
    executive_summary: str
    correction_summary: Dict[str, Any] = {}
    automated_correction: Optional[CorrectedCodeResponse] = None
