from datetime import datetime, timezone
from typing import Any, Dict, List

from sqlalchemy import JSON, DateTime, Float, ForeignKey, Integer, String, Text
from sqlalchemy.orm import Mapped, mapped_column, relationship

from app.db.base import Base


class AnalysisResult(Base):
    """Quality assessment, complexity metrics, and AI summary for a code submission."""

    __tablename__ = "analysis_results"

    id: Mapped[int] = mapped_column(Integer, primary_key=True, index=True)
    submission_id: Mapped[int] = mapped_column(
        Integer,
        ForeignKey("code_submissions.id", ondelete="CASCADE"),
        index=True,
        nullable=False,
    )
    user_id: Mapped[int] = mapped_column(
        Integer, ForeignKey("users.id", ondelete="CASCADE"), index=True, nullable=False
    )

    quality_score: Mapped[float] = mapped_column(Float, nullable=False)
    maintainability_score: Mapped[float] = mapped_column(Float, nullable=False)
    security_score: Mapped[float] = mapped_column(Float, nullable=False)
    performance_score: Mapped[float] = mapped_column(Float, nullable=False)
    readability_score: Mapped[float] = mapped_column(Float, nullable=False)
    reliability_score: Mapped[float] = mapped_column(Float, nullable=False)

    cyclomatic_complexity: Mapped[int] = mapped_column(Integer, default=1, nullable=False)
    lines_of_code: Mapped[int] = mapped_column(Integer, default=0, nullable=False)

    bug_count: Mapped[int] = mapped_column(Integer, default=0, nullable=False)
    critical_count: Mapped[int] = mapped_column(Integer, default=0, nullable=False)
    high_count: Mapped[int] = mapped_column(Integer, default=0, nullable=False)
    medium_count: Mapped[int] = mapped_column(Integer, default=0, nullable=False)
    low_count: Mapped[int] = mapped_column(Integer, default=0, nullable=False)

    summary: Mapped[str] = mapped_column(Text, nullable=False)
    recommendations_json: Mapped[List[str]] = mapped_column(
        JSON, default=list, nullable=False
    )
    static_metrics_json: Mapped[Dict[str, Any]] = mapped_column(
        JSON, default=dict, nullable=False
    )

    model_used: Mapped[str] = mapped_column(String(80), nullable=False)
    processing_time_ms: Mapped[int] = mapped_column(Integer, default=0, nullable=False)
    status: Mapped[str] = mapped_column(String(32), default="completed", nullable=False)

    created_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True),
        default=lambda: datetime.now(timezone.utc),
        index=True,
        nullable=False,
    )

    submission = relationship("CodeSubmission", back_populates="analyses")
    bugs = relationship(
        "DetectedBug",
        back_populates="analysis",
        cascade="all, delete-orphan",
        lazy="selectin",
        order_by="DetectedBug.line_start",
    )
    correction = relationship(
        "CorrectedCode",
        back_populates="analysis",
        uselist=False,
        cascade="all, delete-orphan",
        lazy="selectin",
    )
