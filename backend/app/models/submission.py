from datetime import datetime, timezone

from sqlalchemy import DateTime, ForeignKey, Integer, String, Text
from sqlalchemy.dialects.mysql import LONGTEXT
from sqlalchemy.orm import Mapped, mapped_column, relationship

from app.db.base import Base

LongTextType = Text().with_variant(LONGTEXT(), "mysql")


class CodeSubmission(Base):
    """Source code submitted via editor or file upload."""

    __tablename__ = "code_submissions"

    id: Mapped[int] = mapped_column(Integer, primary_key=True, index=True)
    user_id: Mapped[int] = mapped_column(
        Integer, ForeignKey("users.id", ondelete="CASCADE"), index=True, nullable=False
    )
    title: Mapped[str] = mapped_column(String(200), nullable=False)
    filename: Mapped[str] = mapped_column(String(160), default="main.py", nullable=False)
    language: Mapped[str] = mapped_column(String(40), index=True, nullable=False)
    source_code: Mapped[str] = mapped_column(LongTextType, nullable=False)
    source_type: Mapped[str] = mapped_column(String(24), default="editor", nullable=False)
    file_size_bytes: Mapped[int] = mapped_column(Integer, default=0, nullable=False)
    sha256_hash: Mapped[str] = mapped_column(String(64), index=True, nullable=False)
    created_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True),
        default=lambda: datetime.now(timezone.utc),
        index=True,
        nullable=False,
    )

    owner = relationship("User", back_populates="submissions")
    analyses = relationship(
        "AnalysisResult",
        back_populates="submission",
        cascade="all, delete-orphan",
        lazy="selectin",
    )
    corrections = relationship(
        "CorrectedCode",
        back_populates="submission",
        cascade="all, delete-orphan",
        lazy="selectin",
    )
