import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import {
  ArrowUpRight,
  Bug,
  CheckCircle2,
  Code2,
  FileDiff,
  Gauge,
  Plus,
  Wrench,
} from "lucide-react";
import { analysisService } from "../services/analysisService";
import { AlertBanner } from "../components/common/AlertBanner";
import { EmptyState } from "../components/common/EmptyState";
import { MetricCard } from "../components/common/MetricCard";
import { QualityTrendChart } from "../components/charts/QualityTrendChart";
import { SeverityDistributionChart } from "../components/charts/SeverityDistributionChart";
import { extractApiError, formatDateTime, getScoreTone } from "../utils/formatters";

export function DashboardPage() {
  const [overview, setOverview] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  useEffect(() => {
    let active = true;
    setLoading(true);
    analysisService
      .getOverview()
      .then((data) => {
        if (active) {
          setOverview(data);
          setError("");
        }
      })
      .catch((err) => {
        if (active) setError(extractApiError(err, "Failed to load dashboard metrics."));
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, []);

  if (loading) {
    return (
      <div className="space-y-6">
        <div className="h-8 w-56 animate-pulse rounded-lg bg-slate-200" />
        <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
          {[1, 2, 3, 4].map((item) => (
            <div key={item} className="h-28 animate-pulse rounded-xl bg-white" />
          ))}
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-slate-900">
            Developer Dashboard
          </h1>
          <p className="mt-1 text-sm text-slate-500">
            Monitor code quality scores, detected bugs, and applied automated corrections.
          </p>
        </div>

        <Link
          to="/analyze"
          className="inline-flex items-center gap-2 rounded-xl bg-blue-600 px-4 py-2.5 text-sm font-semibold text-white shadow-sm transition-all duration-150 hover:-translate-y-0.5 hover:bg-blue-700"
        >
          <Plus className="h-4 w-4" />
          Analyse Code
        </Link>
      </div>

      {error && <AlertBanner variant="error" title="Backend Error" message={error} />}

      {overview && (
        <>
          <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
            <MetricCard
              label="Total Code Analyses"
              value={overview.total_analyses}
              subtext={`Avg complexity: ${overview.average_complexity}`}
              icon={Code2}
              iconBg="bg-blue-50 text-blue-600 border-blue-100"
            />
            <MetricCard
              label="Bugs Detected"
              value={overview.total_issues_detected}
              subtext={`${overview.critical_and_high_count} critical or high severity`}
              icon={Bug}
              iconBg="bg-rose-50 text-rose-600 border-rose-100"
            />
            <MetricCard
              label="Issues Corrected"
              value={overview.resolved_issues_count}
              subtext="Marked resolved or auto-applied"
              icon={Wrench}
              iconBg="bg-emerald-50 text-emerald-600 border-emerald-100"
            />
            <MetricCard
              label="Avg Quality Score"
              value={`${overview.average_quality_score}%`}
              subtext={`Avg security score: ${overview.average_security_score}%`}
              icon={Gauge}
              iconBg="bg-amber-50 text-amber-600 border-amber-100"
            />
          </div>

          {overview.total_analyses === 0 ? (
            <EmptyState
              icon={Code2}
              title="No code analyses yet"
              description="Open the Code Analysis workspace to inspect source code, view quality metrics, and generate automated fixes."
              action={
                <Link
                  to="/analyze"
                  className="inline-flex items-center gap-2 rounded-xl bg-blue-600 px-4 py-2.5 text-sm font-semibold text-white transition hover:bg-blue-700"
                >
                  Start First Analysis
                </Link>
              }
            />
          ) : (
            <>
              <div className="grid gap-5 lg:grid-cols-2">
                <QualityTrendChart data={overview.quality_trend} />
                <SeverityDistributionChart data={overview.severity_breakdown} />
              </div>

              <div className="grid gap-5 lg:grid-cols-3">
                <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-card">
                  <h3 className="text-sm font-semibold text-slate-900">
                    Languages Analyzed
                  </h3>
                  <div className="mt-4 space-y-2.5">
                    {overview.language_breakdown.map((lang) => (
                      <div
                        key={lang.language}
                        className="flex items-center justify-between rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2.5 text-xs"
                      >
                        <div>
                          <p className="font-bold uppercase text-slate-900">
                            {lang.language}
                          </p>
                          <p className="text-slate-500">
                            {lang.analyses} audit{lang.analyses === 1 ? "" : "s"} •{" "}
                            {lang.issues} issues
                          </p>
                        </div>
                        <span
                          className={`font-bold ${getScoreTone(lang.avg_quality).text}`}
                        >
                          {lang.avg_quality}%
                        </span>
                      </div>
                    ))}
                  </div>
                </div>

                <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-card lg:col-span-2">
                  <div className="mb-4 flex items-center justify-between">
                    <h3 className="text-sm font-semibold text-slate-900">
                      Recent Analysis History
                    </h3>
                    <Link
                      to="/history"
                      className="text-xs font-semibold text-blue-600 hover:text-blue-700"
                    >
                      View all history
                    </Link>
                  </div>

                  <div className="overflow-x-auto">
                    <table className="w-full text-left text-xs">
                      <thead>
                        <tr className="border-b border-slate-200 text-slate-500">
                          <th className="pb-2.5 font-semibold">Audit</th>
                          <th className="pb-2.5 font-semibold">Language</th>
                          <th className="pb-2.5 font-semibold">Quality</th>
                          <th className="pb-2.5 font-semibold">Bugs</th>
                          <th className="pb-2.5 font-semibold">Date</th>
                          <th className="pb-2.5 text-right font-semibold">Reports</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-100">
                        {overview.recent_analyses.map((item) => (
                          <tr key={item.id} className="hover:bg-slate-50">
                            <td className="py-3 pr-3">
                              <p className="font-semibold text-slate-900">{item.title}</p>
                              <p className="font-mono text-[11px] text-slate-500">
                                {item.filename}
                              </p>
                            </td>
                            <td className="py-3 pr-3 uppercase font-medium text-slate-600">
                              {item.language}
                            </td>
                            <td className="py-3 pr-3">
                              <span
                                className={`inline-flex items-center gap-1 font-bold ${getScoreTone(item.quality_score).text}`}
                              >
                                <CheckCircle2 className="h-3.5 w-3.5" />
                                {item.quality_score}%
                              </span>
                            </td>
                            <td className="py-3 pr-3 text-slate-700">
                              {item.bug_count}
                            </td>
                            <td className="py-3 pr-3 text-slate-500">
                              {formatDateTime(item.created_at)}
                            </td>
                            <td className="py-3 text-right">
                              <div className="inline-flex items-center gap-1.5">
                                <Link
                                  to={`/results/${item.id}`}
                                  className="inline-flex items-center gap-1 rounded-lg border border-slate-200 bg-white px-2.5 py-1 font-medium text-slate-700 transition hover:border-blue-300 hover:bg-blue-50 hover:text-blue-700"
                                >
                                  Results <ArrowUpRight className="h-3 w-3" />
                                </Link>
                                <Link
                                  to={`/corrections/${item.id}`}
                                  className="inline-flex items-center gap-1 rounded-lg border border-slate-200 bg-white px-2 py-1 font-medium text-slate-600 transition hover:border-slate-300 hover:bg-slate-100"
                                  title="Automated Correction"
                                >
                                  <FileDiff className="h-3.5 w-3.5" />
                                </Link>
                              </div>
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </div>
              </div>
            </>
          )}
        </>
      )}
    </div>
  );
}
