import { getScoreTone } from "../../utils/formatters";

export function QualityBreakdown({ analysis }) {
  const dimensions = [
    { label: "Maintainability", value: analysis.maintainability_score },
    { label: "Security", value: analysis.security_score },
    { label: "Performance", value: analysis.performance_score },
    { label: "Readability", value: analysis.readability_score },
    { label: "Reliability", value: analysis.reliability_score },
  ];

  const metrics = analysis.static_metrics_json || {};

  return (
    <div className="grid gap-5 lg:grid-cols-2">
      <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-card">
        <h3 className="text-sm font-semibold text-slate-900">
          Code Quality Metrics
        </h3>
        <div className="mt-4 space-y-3.5">
          {dimensions.map((item) => {
            const tone = getScoreTone(item.value);
            return (
              <div key={item.label}>
                <div className="mb-1.5 flex items-center justify-between text-xs">
                  <span className="font-medium text-slate-700">{item.label}</span>
                  <span className={`font-bold ${tone.text}`}>
                    {Math.round(item.value)} / 100
                  </span>
                </div>
                <div className="h-2.5 w-full overflow-hidden rounded-full bg-slate-100">
                  <div
                    className={`h-full rounded-full transition-all duration-500 ${tone.bar}`}
                    style={{ width: `${Math.min(100, Math.max(0, item.value))}%` }}
                  />
                </div>
              </div>
            );
          })}
        </div>
      </div>

      <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-card">
        <h3 className="text-sm font-semibold text-slate-900">
          Code Complexity & Static Structure
        </h3>
        <div className="mt-4 grid grid-cols-2 gap-3 sm:grid-cols-3">
          <div className="rounded-xl border border-slate-200 bg-slate-50 p-3.5">
            <p className="text-[11px] font-medium text-slate-500">Lines of Code</p>
            <p className="mt-1 text-lg font-bold text-slate-900">
              {analysis.lines_of_code}
            </p>
          </div>
          <div className="rounded-xl border border-slate-200 bg-slate-50 p-3.5">
            <p className="text-[11px] font-medium text-slate-500">Cyclomatic Complexity</p>
            <p className="mt-1 text-lg font-bold text-slate-900">
              {analysis.cyclomatic_complexity}
            </p>
          </div>
          <div className="rounded-xl border border-slate-200 bg-slate-50 p-3.5">
            <p className="text-[11px] font-medium text-slate-500">Max Nesting</p>
            <p className="mt-1 text-lg font-bold text-slate-900">
              {metrics.max_nesting_depth ?? "—"}
            </p>
          </div>
          <div className="rounded-xl border border-slate-200 bg-slate-50 p-3.5">
            <p className="text-[11px] font-medium text-slate-500">Functions</p>
            <p className="mt-1 text-lg font-bold text-slate-900">
              {metrics.function_count ?? "—"}
            </p>
          </div>
          <div className="rounded-xl border border-slate-200 bg-slate-50 p-3.5">
            <p className="text-[11px] font-medium text-slate-500">Comment Ratio</p>
            <p className="mt-1 text-lg font-bold text-slate-900">
              {metrics.comment_ratio_pct !== undefined
                ? `${metrics.comment_ratio_pct}%`
                : "—"}
            </p>
          </div>
          <div className="rounded-xl border border-slate-200 bg-slate-50 p-3.5">
            <p className="text-[11px] font-medium text-slate-500">Syntax Status</p>
            <p
              className={`mt-1 text-sm font-bold ${
                metrics.syntax_valid === false ? "text-rose-600" : "text-emerald-600"
              }`}
            >
              {metrics.syntax_valid === false ? "Syntax Error" : "Valid"}
            </p>
          </div>
        </div>
        {metrics.syntax_error && (
          <p className="mt-3 rounded-lg border border-rose-200 bg-rose-50 px-3 py-2 text-xs font-medium text-rose-700">
            Parser Alert: {metrics.syntax_error}
          </p>
        )}
      </div>
    </div>
  );
}
