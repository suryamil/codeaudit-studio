import { useEffect, useState } from "react";
import { Link, useNavigate, useParams } from "react-router-dom";
import {
  AlertTriangle,
  ArrowLeft,
  CheckCircle2,
  Code2,
  FileDiff,
  FileDown,
  ShieldAlert,
  ShieldCheck,
  Sparkles,
} from "lucide-react";
import { analysisService } from "../services/analysisService";
import { AlertBanner } from "../components/common/AlertBanner";
import { EmptyState } from "../components/common/EmptyState";
import { CodeDiffPanel } from "../components/editor/CodeDiffPanel";
import { Badge } from "../components/common/Badge";
import { extractApiError, getSeverityStyle } from "../utils/formatters";

function LineHighlightedCode({ code, highlightedLines = [], tone = "neutral" }) {
  const lines = (code || "").split("\n");
  const highlightSet = new Set(highlightedLines);

  const highlightBg =
    tone === "removed"
      ? "bg-rose-100/80 text-rose-950"
      : tone === "added"
        ? "bg-emerald-100/80 text-emerald-950"
        : "bg-blue-50 text-slate-900";

  return (
    <div className="code-font max-h-80 overflow-auto py-2 text-xs leading-relaxed">
      {lines.map((line, idx) => {
        const lineNum = idx + 1;
        const isHighlighted = highlightSet.has(lineNum);
        return (
          <div
            key={lineNum}
            className={`flex px-3 py-0.5 ${isHighlighted ? highlightBg : "text-slate-700"}`}
          >
            <span className="mr-3 w-8 shrink-0 select-none text-right text-[11px] text-slate-400">
              {lineNum}
            </span>
            <pre className="whitespace-pre-wrap break-all">{line || " "}</pre>
          </div>
        );
      })}
    </div>
  );
}

export function AutomatedCorrectionPage() {
  const { id } = useParams();
  const navigate = useNavigate();

  const [analysis, setAnalysis] = useState(null);
  const [loading, setLoading] = useState(true);
  const [applying, setApplying] = useState(false);
  const [regenerating, setRegenerating] = useState(false);
  const [downloadingPdf, setDownloadingPdf] = useState(false);
  const [error, setError] = useState("");
  const [successMessage, setSuccessMessage] = useState("");

  useEffect(() => {
    let active = true;
    async function load() {
      setLoading(true);
      setError("");
      try {
        let targetId = id;
        if (!targetId) {
          const history = await analysisService.getHistory({ page: 1, pageSize: 1 });
          if (history.items.length === 0) {
            if (active) {
              setAnalysis(null);
              setLoading(false);
            }
            return;
          }
          targetId = history.items[0].id;
        }
        const data = await analysisService.getAnalysisById(targetId);
        if (active) setAnalysis(data);
      } catch (err) {
        if (active) {
          setError(extractApiError(err, "Unable to load automated correction."));
        }
      } finally {
        if (active) setLoading(false);
      }
    }
    load();
    return () => {
      active = false;
    };
  }, [id]);

  const handleRegenerateCorrection = async () => {
    if (!analysis) return;
    setRegenerating(true);
    setError("");
    setSuccessMessage("");
    try {
      await analysisService.generateCorrection({ analysisId: analysis.id });
      const refreshed = await analysisService.getAnalysisById(analysis.id);
      setAnalysis(refreshed);
      setSuccessMessage(
        "Generated fresh automated correction and completed static & security re-verification."
      );
    } catch (err) {
      setError(extractApiError(err, "Failed to generate automated correction."));
    } finally {
      setRegenerating(false);
    }
  };

  const handleApplyCorrection = async () => {
    if (!analysis) return;
    if (analysis.status === "corrected" || analysis.status === "partially_corrected") {
      navigate("/analyze", {
        state: {
          preloadedCode: analysis.corrected_code,
          language: analysis.language,
          filename: analysis.filename,
          title: analysis.title,
        },
      });
      return;
    }

    setApplying(true);
    setError("");
    setSuccessMessage("");
    try {
      const updated = await analysisService.applyCorrection(analysis.id);
      setAnalysis(updated);
      setSuccessMessage(
        updated.status === "partially_corrected"
          ? "Verified fixes marked resolved. Unresolved items remain flagged below. Original file preserved."
          : "All verified fixes marked resolved without overwriting original file. Click again to load corrected code into the editor."
      );
    } catch (err) {
      setError(extractApiError(err, "Failed to apply automated correction."));
    } finally {
      setApplying(false);
    }
  };

  if (loading) {
    return <div className="h-80 animate-pulse rounded-2xl bg-white" />;
  }

  if (!analysis && !error) {
    return (
      <EmptyState
        icon={FileDiff}
        title="No automated corrections yet"
        description="Analyze a source file first to inspect side-by-side repairs, static re-verification, and per-line explanations."
        action={
          <Link
            to="/analyze"
            className="inline-flex items-center gap-2 rounded-xl bg-blue-600 px-4 py-2.5 text-sm font-semibold text-white hover:bg-blue-700"
          >
            Go to Code Analysis
          </Link>
        }
      />
    );
  }

  const verification = analysis?.correction_verification || {};
  const diffInfo = verification.diff || {};
  const fixedIssues = verification.fixed_issues || [];
  const unresolvedIssues = verification.unresolved_issues || [];
  const remainingFindings = verification.remaining_findings || [];
  const notes = analysis?.correction_notes || [];

  const isSyntaxValid = verification.syntax_valid !== false;
  const isApplied =
    analysis?.status === "corrected" || analysis?.status === "partially_corrected";

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-slate-900">
            Automated Code Correction
          </h1>
          <p className="mt-1 text-sm text-slate-500">
            Side-by-side AI code repair with modified line highlighting, static re-analysis verification, and original file preservation.
          </p>
        </div>

        {analysis && (
          <div className="flex flex-wrap items-center gap-2">
            <Link
              to={`/results/${analysis.id}`}
              className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3.5 py-2 text-xs font-semibold text-slate-700 transition hover:bg-slate-50"
            >
              <ArrowLeft className="h-3.5 w-3.5" />
              Back to Results
            </Link>
            <button
              type="button"
              disabled={downloadingPdf}
              onClick={async () => {
                setDownloadingPdf(true);
                try {
                  await analysisService.downloadReportPdf(analysis.id);
                } catch (err) {
                  setError(extractApiError(err, "Failed to download PDF report."));
                } finally {
                  setDownloadingPdf(false);
                }
              }}
              className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3.5 py-2 text-xs font-semibold text-slate-700 transition hover:bg-slate-50 disabled:opacity-60"
            >
              <FileDown className="h-3.5 w-3.5 text-blue-600" />
              {downloadingPdf ? "Exporting PDF..." : "Download PDF Report"}
            </button>
            <button
              type="button"
              onClick={() =>
                navigate("/analyze", {
                  state: {
                    preloadedCode: analysis.corrected_code || analysis.original_code,
                    language: analysis.language,
                    filename: analysis.filename,
                    title: analysis.title,
                  },
                })
              }
              className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3.5 py-2 text-xs font-semibold text-slate-700 transition hover:border-blue-300 hover:bg-blue-50 hover:text-blue-700"
            >
              <Code2 className="h-3.5 w-3.5" />
              Open in Editor
            </button>
          </div>
        )}
      </div>

      {error && (
        <AlertBanner
          variant="error"
          title="Correction Error"
          message={error}
          onDismiss={() => setError("")}
        />
      )}
      {successMessage && (
        <AlertBanner
          variant="success"
          message={successMessage}
          onDismiss={() => setSuccessMessage("")}
        />
      )}

      {analysis && (
        <>
          {/* Post-Correction Static & Security Verification Summary */}
          <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-card">
            <div className="flex flex-wrap items-start justify-between gap-4">
              <div className="space-y-2">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="font-bold text-slate-900">{analysis.title}</span>
                  <span className="rounded-md border border-slate-200 bg-slate-50 px-2 py-0.5 font-mono text-xs text-slate-700">
                    {analysis.filename}
                  </span>
                  <span className="inline-flex items-center gap-1 rounded-md bg-blue-50 px-2 py-0.5 text-xs font-medium text-blue-700">
                    <Sparkles className="h-3 w-3" />
                    {analysis.model_used}
                  </span>
                  {isApplied && (
                    <span className="inline-flex items-center gap-1 rounded-full border border-emerald-200 bg-emerald-50 px-2.5 py-0.5 text-xs font-semibold text-emerald-700">
                      <CheckCircle2 className="h-3.5 w-3.5" />
                      {analysis.status === "partially_corrected"
                        ? "Partially Applied"
                        : "Correction Applied"}
                    </span>
                  )}
                </div>

                {verification.verification_summary && (
                  <div
                    className={`flex items-start gap-2.5 rounded-xl border p-3 text-xs leading-relaxed ${
                      verification.verification_status === "verified_clean_static"
                        ? "border-emerald-200 bg-emerald-50 text-emerald-900"
                        : verification.verification_status === "validation_failed"
                          ? "border-rose-200 bg-rose-50 text-rose-900"
                          : "border-amber-200 bg-amber-50 text-amber-900"
                    }`}
                  >
                    {verification.verification_status === "verified_clean_static" ? (
                      <ShieldCheck className="mt-0.5 h-4 w-4 shrink-0 text-emerald-600" />
                    ) : (
                      <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-amber-600" />
                    )}
                    <div>
                      <p className="font-semibold">Post-Correction Static & Security Re-Analysis</p>
                      <p className="mt-0.5 opacity-90">{verification.verification_summary}</p>
                    </div>
                  </div>
                )}
              </div>

              {verification.after_quality_score !== undefined && (
                <div className="flex shrink-0 items-center gap-4 rounded-xl border border-slate-200 bg-slate-50 px-4 py-3 text-xs">
                  <div>
                    <p className="text-slate-500">Original Score</p>
                    <p className="mt-0.5 text-lg font-bold text-slate-800">
                      {analysis.quality_score}%
                    </p>
                  </div>
                  <span className="text-slate-400">→</span>
                  <div>
                    <p className="text-slate-500">Post-Fix Static</p>
                    <p className="mt-0.5 text-lg font-bold text-emerald-700">
                      {verification.after_quality_score}%
                    </p>
                  </div>
                </div>
              )}
            </div>
          </div>

          {/* Side-by-Side Diff Editor */}
          <CodeDiffPanel
            originalCode={analysis.original_code}
            correctedCode={analysis.corrected_code}
            language={analysis.language}
            filename={analysis.filename}
            modifiedLinesCount={diffInfo.total_modified_lines || 0}
            onApplyCorrection={handleApplyCorrection}
            onRegenerateCorrection={handleRegenerateCorrection}
            applying={applying}
            regenerating={regenerating}
            isApplied={isApplied}
            disableApply={!isSyntaxValid}
          />

          {/* Original vs Corrected Line-Highlighted View (Original Preserved) */}
          <div className="grid gap-5 lg:grid-cols-2">
            <div className="overflow-hidden rounded-xl border border-slate-200 bg-white shadow-card">
              <div className="flex items-center justify-between border-b border-slate-200 bg-rose-50/70 px-4 py-2.5 text-xs">
                <span className="font-semibold uppercase tracking-wider text-rose-700">
                  Original Source Code (Preserved)
                </span>
                <span className="text-rose-600">
                  {(diffInfo.modified_original_lines || []).length} line(s) changed
                </span>
              </div>
              <LineHighlightedCode
                code={analysis.original_code}
                highlightedLines={diffInfo.modified_original_lines || []}
                tone="removed"
              />
            </div>

            <div className="overflow-hidden rounded-xl border border-slate-200 bg-white shadow-card">
              <div className="flex items-center justify-between border-b border-slate-200 bg-emerald-50/70 px-4 py-2.5 text-xs">
                <span className="font-semibold uppercase tracking-wider text-emerald-700">
                  Corrected Source Code
                </span>
                <span className="text-emerald-700">
                  {(diffInfo.modified_corrected_lines || []).length} line(s) updated
                </span>
              </div>
              <LineHighlightedCode
                code={analysis.corrected_code || "No corrected code was generated."}
                highlightedLines={diffInfo.modified_corrected_lines || []}
                tone="added"
              />
            </div>
          </div>

          {/* Fixed vs Unresolved Issues Honest Breakdown */}
          {(fixedIssues.length > 0 || unresolvedIssues.length > 0 || remainingFindings.length > 0) && (
            <div className="grid gap-5 lg:grid-cols-2">
              <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-card">
                <h2 className="flex items-center gap-2 text-sm font-bold text-slate-900">
                  <CheckCircle2 className="h-4 w-4 text-emerald-600" />
                  Bugs & Issues Fixed ({fixedIssues.length})
                </h2>
                {fixedIssues.length === 0 ? (
                  <p className="mt-3 text-xs text-slate-500">
                    No prior issues were confirmed fixed by static re-analysis.
                  </p>
                ) : (
                  <ul className="mt-3 space-y-2.5">
                    {fixedIssues.map((item, idx) => (
                      <li
                        key={`${item.title}-${idx}`}
                        className="rounded-lg border border-emerald-200 bg-emerald-50/50 p-3 text-xs"
                      >
                        <div className="flex items-center justify-between gap-2">
                          <span className="font-semibold text-slate-900">
                            {item.title}
                          </span>
                          <span className="font-mono text-[11px] text-slate-500">
                            Line {item.line_start}
                          </span>
                        </div>
                        <p className="mt-1 text-emerald-800">{item.verification}</p>
                      </li>
                    ))}
                  </ul>
                )}
              </div>

              <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-card">
                <h2 className="flex items-center gap-2 text-sm font-bold text-slate-900">
                  <ShieldAlert className="h-4 w-4 text-amber-600" />
                  Unresolved & Remaining Findings ({unresolvedIssues.length + remainingFindings.length})
                </h2>
                {unresolvedIssues.length === 0 && remainingFindings.length === 0 ? (
                  <p className="mt-3 text-xs text-emerald-700">
                    Static & security re-analysis detected 0 remaining issues.
                  </p>
                ) : (
                  <ul className="mt-3 space-y-2.5">
                    {unresolvedIssues.map((item, idx) => (
                      <li
                        key={`unres-${idx}`}
                        className="rounded-lg border border-amber-200 bg-amber-50/60 p-3 text-xs"
                      >
                        <p className="font-semibold text-slate-900">{item.title}</p>
                        <p className="mt-1 text-amber-900">{item.reason}</p>
                      </li>
                    ))}
                    {remainingFindings.map((item, idx) => (
                      <li
                        key={`rem-${idx}`}
                        className="rounded-lg border border-rose-200 bg-rose-50/60 p-3 text-xs"
                      >
                        <div className="flex items-center justify-between gap-2">
                          <span className="font-semibold text-slate-900">{item.title}</span>
                          <span className="font-mono text-[11px] text-rose-700">
                            Line {item.line_start}
                          </span>
                        </div>
                        <p className="mt-1 text-rose-900">{item.description}</p>
                      </li>
                    ))}
                  </ul>
                )}
              </div>
            </div>
          )}

          {/* Explanation of Every Modification */}
          <div className="space-y-3">
            <h2 className="text-lg font-bold text-slate-900">
              Explanation of Every Modification
            </h2>
            {notes.length === 0 && analysis.issues.length === 0 ? (
              <div className="rounded-xl border border-slate-200 bg-white p-5 text-sm text-slate-600 shadow-card">
                No modifications were required; the submitted file passed static and AI inspection.
              </div>
            ) : notes.length > 0 ? (
              notes.map((note, idx) => (
                <div
                  key={`${note.title}-${idx}`}
                  className="rounded-xl border border-slate-200 bg-white p-5 shadow-card"
                >
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="font-mono text-xs font-bold text-blue-600">
                      MODIFICATION #{idx + 1}
                    </span>
                    <Badge className="border-slate-200 bg-slate-50 font-mono text-slate-700">
                      Lines {note.line_range}
                    </Badge>
                    <h3 className="text-sm font-semibold text-slate-900">
                      {note.title}
                    </h3>
                  </div>
                  <p className="mt-2 text-sm text-slate-600">{note.explanation}</p>
                </div>
              ))
            ) : (
              analysis.issues.map((issue, idx) => {
                const sev = getSeverityStyle(issue.severity);
                return (
                  <div
                    key={issue.id}
                    className="rounded-xl border border-slate-200 bg-white p-5 shadow-card"
                  >
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="font-mono text-xs font-bold text-blue-600">
                        FIX #{idx + 1}
                      </span>
                      <Badge className={sev.badge}>{sev.label}</Badge>
                      <Badge className="border-slate-200 bg-slate-50 font-mono text-slate-700">
                        Lines {issue.line_start}
                        {issue.line_end > issue.line_start ? `–${issue.line_end}` : ""}
                      </Badge>
                      <h3 className="text-sm font-semibold text-slate-900">
                        {issue.title}
                      </h3>
                    </div>
                    <p className="mt-2 text-sm text-slate-600">{issue.description}</p>
                    <p className="mt-1.5 text-xs font-medium text-blue-700">
                      Applied Change: {issue.suggestion}
                    </p>
                  </div>
                );
              })
            )}
          </div>
        </>
      )}
    </div>
  );
}
