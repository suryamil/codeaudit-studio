import { useEffect, useState } from "react";
import { Link, useParams } from "react-router-dom";
import {
  ArrowRight,
  Bug,
  ClipboardCheck,
  FileDown,
  FileDiff,
  Lightbulb,
  ShieldAlert,
  Sparkles,
} from "lucide-react";
import { analysisService } from "../services/analysisService";
import { AlertBanner } from "../components/common/AlertBanner";
import { EmptyState } from "../components/common/EmptyState";
import { ScoreRing } from "../components/common/ScoreRing";
import { IssueCard } from "../components/analysis/IssueCard";
import { QualityBreakdown } from "../components/analysis/QualityBreakdown";
import { QualityRadarChart } from "../components/charts/QualityRadarChart";
import { extractApiError, formatDateTime } from "../utils/formatters";

export function ResultsPage() {
  const { id } = useParams();
  const [analysis, setAnalysis] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [updatingIssueId, setUpdatingIssueId] = useState(null);
  const [downloadingPdf, setDownloadingPdf] = useState(false);
  const [notice, setNotice] = useState("");
  const [filterMode, setFilterMode] = useState("all");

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
        if (active) setError(extractApiError(err, "Unable to load analysis results."));
      } finally {
        if (active) setLoading(false);
      }
    }
    load();
    return () => {
      active = false;
    };
  }, [id]);

  const handleToggleResolve = async (issueId, isResolved) => {
    if (!analysis) return;
    setUpdatingIssueId(issueId);
    setNotice("");
    try {
      const updated = await analysisService.toggleIssueResolution(
        analysis.id,
        issueId,
        isResolved
      );
      setAnalysis((prev) => ({
        ...prev,
        issues: prev.issues.map((issue) =>
          issue.id === issueId ? updated : issue
        ),
      }));
      setNotice(
        isResolved
          ? "Issue marked as resolved."
          : "Issue reopened for tracking."
      );
    } catch (err) {
      setError(extractApiError(err, "Failed to update issue status."));
    } finally {
      setUpdatingIssueId(null);
    }
  };

  if (loading) {
    return <div className="h-80 animate-pulse rounded-2xl bg-white" />;
  }

  if (!analysis && !error) {
    return (
      <EmptyState
        icon={ClipboardCheck}
        title="No analysis results available"
        description="Run a source code analysis first to view quality scores, security findings, complexity metrics, and AI recommendations."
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

  const securityIssues =
    analysis?.issues.filter((item) => item.category === "security") || [];
  const bugAndQualityIssues =
    analysis?.issues.filter((item) => item.category !== "security") || [];
  const visibleIssues =
    filterMode === "security"
      ? securityIssues
      : filterMode === "bugs"
        ? bugAndQualityIssues
        : analysis?.issues || [];

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-slate-900">
            Analysis Results
          </h1>
          <p className="mt-1 text-sm text-slate-500">
            Comprehensive code quality score, bug detection, security posture, and complexity metrics.
          </p>
        </div>

        {analysis && (
          <div className="flex flex-wrap items-center gap-2.5">
            <button
              type="button"
              disabled={downloadingPdf}
              onClick={async () => {
                setDownloadingPdf(true);
                setNotice("");
                try {
                  await analysisService.downloadReportPdf(analysis.id);
                  setNotice(`Downloaded codeaudit_report_${analysis.id}.pdf`);
                } catch (err) {
                  setError(extractApiError(err, "Failed to download PDF report."));
                } finally {
                  setDownloadingPdf(false);
                }
              }}
              className="inline-flex items-center gap-2 rounded-xl border border-slate-200 bg-white px-4 py-2.5 text-sm font-semibold text-slate-700 shadow-sm transition hover:bg-slate-50 disabled:opacity-60"
            >
              <FileDown className="h-4 w-4 text-blue-600" />
              {downloadingPdf ? "Preparing PDF..." : "Download PDF Report"}
            </button>

            <Link
              to={`/corrections/${analysis.id}`}
              className="inline-flex items-center gap-2 rounded-xl bg-blue-600 px-4 py-2.5 text-sm font-semibold text-white shadow-sm transition hover:bg-blue-700"
            >
              <FileDiff className="h-4 w-4" />
              View Automated Correction
              <ArrowRight className="h-4 w-4" />
            </Link>
          </div>
        )}
      </div>

      {error && (
        <AlertBanner
          variant="error"
          message={error}
          onDismiss={() => setError("")}
        />
      )}
      {notice && (
        <AlertBanner
          variant="success"
          message={notice}
          onDismiss={() => setNotice("")}
        />
      )}

      {analysis && (
        <>
          {/* Overall Quality Banner */}
          <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-card">
            <div className="flex flex-col justify-between gap-6 lg:flex-row lg:items-center">
              <div className="space-y-2.5">
                <div className="flex flex-wrap items-center gap-2 text-xs text-slate-500">
                  <span className="rounded-md border border-slate-200 bg-slate-50 px-2.5 py-0.5 font-mono font-semibold text-slate-800">
                    {analysis.filename}
                  </span>
                  <span className="uppercase font-semibold text-blue-700">
                    {analysis.language}
                  </span>
                  <span>• {formatDateTime(analysis.created_at)}</span>
                  <span className="inline-flex items-center gap-1 rounded-md bg-blue-50 px-2 py-0.5 font-medium text-blue-700">
                    <Sparkles className="h-3 w-3" />
                    {analysis.model_used}
                  </span>
                </div>
                <h2 className="text-xl font-bold text-slate-900">{analysis.title}</h2>
                <div className="flex items-start gap-2 rounded-xl border border-blue-100 bg-blue-50/60 p-3.5 text-sm text-slate-700">
                  <Lightbulb className="mt-0.5 h-4 w-4 shrink-0 text-blue-600" />
                  <p>{analysis.summary}</p>
                </div>
              </div>

              <div className="flex shrink-0 items-center gap-6">
                <ScoreRing score={analysis.quality_score} label="Overall Quality" />
                <ScoreRing score={analysis.security_score} label="Security" />
                <ScoreRing score={analysis.reliability_score} label="Reliability" />
              </div>
            </div>
          </div>

          {/* Code Quality Metrics & Complexity */}
          <div className="grid gap-5 xl:grid-cols-3">
            <div className="xl:col-span-2">
              <QualityBreakdown analysis={analysis} />
            </div>
            <QualityRadarChart analysis={analysis} />
          </div>

          {/* Security & Bug Detection Findings + AI Recommendations */}
          <div className="space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <h3 className="text-lg font-bold text-slate-900">
                  Bug Detection, Security Issues & AI Recommendations
                </h3>
                <p className="text-xs text-slate-500">
                  {analysis.issues.length} total findings ({securityIssues.length} security,{" "}
                  {bugAndQualityIssues.length} bugs & quality)
                </p>
              </div>

              <div className="flex items-center gap-2 rounded-xl border border-slate-200 bg-white p-1">
                {[
                  { id: "all", label: `All (${analysis.issues.length})`, icon: ClipboardCheck },
                  { id: "bugs", label: `Bugs & Quality (${bugAndQualityIssues.length})`, icon: Bug },
                  { id: "security", label: `Security (${securityIssues.length})`, icon: ShieldAlert },
                ].map(({ id: tabId, label, icon: Icon }) => (
                  <button
                    key={tabId}
                    type="button"
                    onClick={() => setFilterMode(tabId)}
                    className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-semibold transition ${
                      filterMode === tabId
                        ? "bg-navy-900 text-white"
                        : "text-slate-600 hover:bg-slate-100"
                    }`}
                  >
                    <Icon className="h-3.5 w-3.5" />
                    {label}
                  </button>
                ))}
              </div>
            </div>

            {visibleIssues.length === 0 ? (
              <div className="rounded-xl border border-emerald-200 bg-emerald-50 p-6 text-sm font-medium text-emerald-800">
                No issues in this category were detected for the submitted source code.
              </div>
            ) : (
              <div className="space-y-3">
                {visibleIssues.map((issue) => (
                  <IssueCard
                    key={issue.id}
                    issue={issue}
                    updating={updatingIssueId === issue.id}
                    onToggleResolve={handleToggleResolve}
                  />
                ))}
              </div>
            )}
          </div>
        </>
      )}
    </div>
  );
}
