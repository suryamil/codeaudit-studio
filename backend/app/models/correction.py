from datetime import datetime, timezone
from typing import Any, Dict, List, Optional

from sqlalchemy import JSON, Boolean, DateTime, ForeignKey, Integer, String, Text
from sqlalchemy.dialects.mysql import LONGTEXT
from sqlalchemy.orm import Mapped, mapped_column, relationship

from app.db.base import Base

LongTextType = Text().with_variant(LONGTEXT(), "mysql")


class CorrectedCode(Base):
    """Automated AI-generated source code repair linked to a submission and analysis."""

    __tablename__ = "corrected_codes"

    id: Mapped[int] = mapped_column(Integer, primary_key=True, index=True)
    submission_id: Mapped[int] = mapped_column(
        Integer,
        ForeignKey("code_submissions.id", ondelete="CASCADE"),
        index=True,
        nullable=False,
    )
    analysis_id: Mapped[Optional[int]] = mapped_column(
        Integer,
        ForeignKey("analysis_results.id", ondelete="SET NULL"),
        index=True,
        nullable=True,
    )
    user_id: Mapped[int] = mapped_column(
        Integer, ForeignKey("users.id", ondelete="CASCADE"), index=True, nullable=False
    )

    original_code: Mapped[str] = mapped_column(LongTextType, nullable=False)
    corrected_code: Mapped[str] = mapped_column(LongTextType, nullable=False)
    explanation_summary: Mapped[str] = mapped_column(Text, nullable=False)
    correction_notes_json: Mapped[List[Dict[str, Any]]] = mapped_column(
        JSON, default=list, nullable=False
    )
    verification_report_json: Mapped[Dict[str, Any]] = mapped_column(
        JSON, default=dict, nullable=False
    )
    model_used: Mapped[str] = mapped_column(String(80), nullable=False)
    is_applied: Mapped[bool] = mapped_column(Boolean, default=False, nullable=False)
    applied_at: Mapped[Optional[datetime]] = mapped_column(
        DateTime(timezone=True), nullable=True
    )
    created_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True),
        default=lambda: datetime.now(timezone.utc),
        nullable=False,
    )

    submission = relationship("CodeSubmission", back_populates="corrections")
    analysis = relationship("AnalysisResult", back_populates="correction")
