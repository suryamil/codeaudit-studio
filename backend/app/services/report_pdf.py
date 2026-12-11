from io import BytesIO
from typing import Any, Dict, List
from xml.sax.saxutils import escape

from reportlab.lib import colors
from reportlab.lib.pagesizes import A4
from reportlab.lib.styles import ParagraphStyle, getSampleStyleSheet
from reportlab.lib.units import mm
from reportlab.platypus import (
    Paragraph,
    SimpleDocTemplate,
    Spacer,
    Table,
    TableStyle,
)

from app.core.config import get_settings
from app.models.analysis import AnalysisResult
from app.services.analysis.language_detector import format_language_display


def _safe_text(value: Any) -> str:
    return escape(str(value if value is not None else ""))


def generate_analysis_pdf_bytes(analysis: AnalysisResult) -> bytes:
    """
    Generate a downloadable PDF analysis report containing project metadata,
    overall quality score, bugs detected, security issues, quality metrics,
    AI recommendations, correction summary, and analysis date.
    """
    settings = get_settings()
    submission = analysis.submission
    correction = analysis.correction
    metrics: Dict[str, Any] = analysis.static_metrics_json or {}
    recommendations: List[str] = analysis.recommendations_json or []

    all_bugs = list(analysis.bugs or [])
    security_issues = [b for b in all_bugs if b.category == "security"]
    bugs_detected = [b for b in all_bugs if b.category != "security"]

    buffer = BytesIO()
    doc = SimpleDocTemplate(
        buffer,
        pagesize=A4,
        leftMargin=16 * mm,
        rightMargin=16 * mm,
        topMargin=16 * mm,
        bottomMargin=16 * mm,
        title=f"{settings.APP_NAME} - Analysis Report #{analysis.id}",
        author=settings.APP_NAME,
    )

    styles = getSampleStyleSheet()
    navy = colors.HexColor("#0D1830")
    blue = colors.HexColor("#2563EB")
    slate_dark = colors.HexColor("#0F172A")
    slate_muted = colors.HexColor("#475569")
    border_grey = colors.HexColor("#CBD5E1")
    bg_light = colors.HexColor("#F8FAFC")

    title_style = ParagraphStyle(
        "ReportTitle",
        parent=styles["Heading1"],
        fontName="Helvetica-Bold",
        fontSize=18,
        textColor=navy,
        spaceAfter=4,
    )
    subtitle_style = ParagraphStyle(
        "ReportSubtitle",
        parent=styles["Normal"],
        fontName="Helvetica",
        fontSize=9.5,
        textColor=slate_muted,
        spaceAfter=12,
    )
    section_style = ParagraphStyle(
        "SectionHeader",
        parent=styles["Heading2"],
        fontName="Helvetica-Bold",
        fontSize=12,
        textColor=navy,
        spaceBefore=12,
        spaceAfter=6,
    )
    body_style = ParagraphStyle(
        "BodyCopy",
        parent=styles["Normal"],
        fontName="Helvetica",
        fontSize=9.5,
        leading=13.5,
        textColor=slate_dark,
        spaceAfter=4,
    )
    small_style = ParagraphStyle(
        "SmallCopy",
        parent=styles["Normal"],
        fontName="Helvetica",
        fontSize=8.5,
        leading=12,
        textColor=slate_muted,
    )

    story: List[Any] = []

    # Header
    story.append(
        Paragraph(
            f"{_safe_text(settings.APP_NAME)} — Source Code Quality Assessment Report",
            title_style,
        )
    )
    story.append(
        Paragraph(
            "AI-Powered Intelligent Source Code Quality Assessment, Bug Detection & Automated Correction System",
            subtitle_style,
        )
    )

    # Report Metadata Table
    analysis_date = analysis.created_at.strftime("%Y-%m-%d %H:%M:%S UTC")
    language_display = format_language_display(submission.language)
    meta_rows = [
        ["Project / Application", settings.APP_NAME, "Analysis ID", f"#{analysis.id}"],
        ["Audit Title", submission.title, "Analysis Date", analysis_date],
        ["Original Filename", submission.filename, "Programming Language", language_display],
        [
            "Overall Quality Score",
            f"{analysis.quality_score} / 100",
            "AI Model",
            analysis.model_used,
        ],
    ]
    meta_table = Table(meta_rows, colWidths=[38 * mm, 52 * mm, 38 * mm, 50 * mm])
    meta_table.setStyle(
        TableStyle(
            [
                ("BACKGROUND", (0, 0), (0, -1), bg_light),
                ("BACKGROUND", (2, 0), (2, -1), bg_light),
                ("FONTNAME", (0, 0), (0, -1), "Helvetica-Bold"),
                ("FONTNAME", (2, 0), (2, -1), "Helvetica-Bold"),
                ("FONTNAME", (1, 0), (1, -1), "Helvetica"),
                ("FONTNAME", (3, 0), (3, -1), "Helvetica"),
                ("FONTSIZE", (0, 0), (-1, -1), 8.5),
                ("TEXTCOLOR", (0, 0), (-1, -1), slate_dark),
                ("GRID", (0, 0), (-1, -1), 0.5, border_grey),
                ("VALIGN", (0, 0), (-1, -1), "MIDDLE"),
                ("TOPPADDING", (0, 0), (-1, -1), 5),
                ("BOTTOMPADDING", (0, 0), (-1, -1), 5),
                ("LEFTPADDING", (0, 0), (-1, -1), 6),
                ("RIGHTPADDING", (0, 0), (-1, -1), 6),
            ]
        )
    )
    story.append(meta_table)

    # Executive Summary
    story.append(Paragraph("Executive Summary", section_style))
    story.append(Paragraph(_safe_text(analysis.summary), body_style))

    # Code Quality Metrics
    story.append(Paragraph("Code Quality Metrics & Complexity", section_style))
    metric_rows = [
        ["Metric", "Value", "Metric", "Value"],
        [
            "Overall Quality Score",
            f"{analysis.quality_score} / 100",
            "Maintainability Score",
            f"{analysis.maintainability_score} / 100",
        ],
        [
            "Security Score",
            f"{analysis.security_score} / 100",
            "Performance Score",
            f"{analysis.performance_score} / 100",
        ],
        [
            "Readability Score",
            f"{analysis.readability_score} / 100",
            "Reliability Score",
            f"{analysis.reliability_score} / 100",
        ],
        [
            "Lines of Code (LOC)",
            str(analysis.lines_of_code),
            "Cyclomatic Complexity",
            str(analysis.cyclomatic_complexity),
        ],
        [
            "Max Nesting Depth",
            str(metrics.get("max_nesting_depth", "N/A")),
            "Syntax Status",
            "Valid" if metrics.get("syntax_valid", True) else "Syntax Error",
        ],
    ]
    metric_table = Table(metric_rows, colWidths=[48 * mm, 41 * mm, 48 * mm, 41 * mm])
    metric_table.setStyle(
        TableStyle(
            [
                ("BACKGROUND", (0, 0), (-1, 0), navy),
                ("TEXTCOLOR", (0, 0), (-1, 0), colors.white),
                ("FONTNAME", (0, 0), (-1, 0), "Helvetica-Bold"),
                ("FONTSIZE", (0, 0), (-1, -1), 8.5),
                ("GRID", (0, 0), (-1, -1), 0.5, border_grey),
                ("ROWBACKGROUNDS", (0, 1), (-1, -1), [colors.white, bg_light]),
                ("TOPPADDING", (0, 0), (-1, -1), 5),
                ("BOTTOMPADDING", (0, 0), (-1, -1), 5),
                ("LEFTPADDING", (0, 0), (-1, -1), 6),
            ]
        )
    )
    story.append(metric_table)

    # Security Issues
    story.append(
        Paragraph(f"Security Issues ({len(security_issues)})", section_style)
    )
    if not security_issues:
        story.append(
            Paragraph("No security vulnerabilities were detected.", body_style)
        )
    else:
        for idx, issue in enumerate(security_issues, start=1):
            cwe = f" [{_safe_text(issue.cwe_id)}]" if issue.cwe_id else ""
            story.append(
                Paragraph(
                    f"<b>{idx}. [{_safe_text(issue.severity.upper())}]{cwe} {_safe_text(issue.title)}</b> "
                    f"(Lines {issue.line_start}–{issue.line_end})",
                    body_style,
                )
            )
            story.append(
                Paragraph(
                    f"<b>Description:</b> {_safe_text(issue.description)}<br/>"
                    f"<b>Impact:</b> {_safe_text(issue.impact)}<br/>"
                    f"<b>Remediation:</b> {_safe_text(issue.suggestion)}",
                    small_style,
                )
            )
            story.append(Spacer(1, 4))

    # Bugs & Code Quality Issues
    story.append(
        Paragraph(f"Bugs & Quality Issues Detected ({len(bugs_detected)})", section_style)
    )
    if not bugs_detected:
        story.append(
            Paragraph("No functional bugs or code quality issues were detected.", body_style)
        )
    else:
        for idx, issue in enumerate(bugs_detected, start=1):
            status_tag = "Resolved" if issue.is_resolved else "Open"
            story.append(
                Paragraph(
                    f"<b>{idx}. [{_safe_text(issue.severity.upper())} | {_safe_text(issue.category)}] "
                    f"{_safe_text(issue.title)}</b> (Lines {issue.line_start}–{issue.line_end}, {status_tag})",
                    body_style,
                )
            )
            story.append(
                Paragraph(
                    f"<b>Details:</b> {_safe_text(issue.description)}<br/>"
                    f"<b>Suggestion:</b> {_safe_text(issue.suggestion)}",
                    small_style,
                )
            )
            story.append(Spacer(1, 4))

    # AI Recommendations
    story.append(Paragraph("AI Recommendations", section_style))
    if not recommendations:
        story.append(
            Paragraph("No additional architectural recommendations provided.", body_style)
        )
    else:
        for idx, rec in enumerate(recommendations, start=1):
            story.append(
                Paragraph(f"{idx}. {_safe_text(rec)}", body_style)
            )

    # Automated Correction Summary
    story.append(Paragraph("Automated Correction Summary", section_style))
    if correction is None:
        story.append(
            Paragraph(
                "No automated code correction was generated for this analysis.",
                body_style,
            )
        )
    else:
        ver = correction.verification_report_json or {}
        ver_status = ver.get("verification_summary") or (
            "Correction generated and stored separately from original submission."
        )
        applied_label = "Applied" if correction.is_applied else "Not Yet Applied"
        after_score = ver.get("after_quality_score")
        score_text = f" | Post-Fix Static Score: {after_score} / 100" if after_score is not None else ""

        story.append(
            Paragraph(
                f"<b>Correction Status:</b> {applied_label}{_safe_text(score_text)}<br/>"
                f"<b>Verification:</b> {_safe_text(ver_status)}<br/>"
                f"<b>Summary:</b> {_safe_text(correction.explanation_summary)}",
                body_style,
            )
        )

        notes = correction.correction_notes_json or []
        if notes:
            story.append(Spacer(1, 3))
            for idx, note in enumerate(notes[:12], start=1):
                story.append(
                    Paragraph(
                        f"• <b>Modification {idx} (Lines {_safe_text(note.get('line_range', '?'))}):</b> "
                        f"{_safe_text(note.get('title', ''))} — {_safe_text(note.get('explanation', ''))}",
                        small_style,
                    )
                )

    story.append(Spacer(1, 8))
    story.append(
        Paragraph(
            f"Generated by {_safe_text(settings.APP_NAME)} | Original source file ({_safe_text(submission.filename)}) preserved intact.",
            ParagraphStyle(
                "FooterNote",
                parent=small_style,
                textColor=blue,
            ),
        )
    )

    doc.build(story)
    return buffer.getvalue()
