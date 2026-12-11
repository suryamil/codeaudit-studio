import { CheckCircle2, Circle, ShieldAlert } from "lucide-react";
import { getSeverityStyle } from "../../utils/formatters";
import { Badge } from "../common/Badge";

export function IssueCard({ issue, onToggleResolve, updating = false }) {
  const sev = getSeverityStyle(issue.severity);

  return (
    <div
      className={`rounded-xl border p-5 transition-all duration-200 ${
        issue.is_resolved
          ? "border-emerald-200 bg-emerald-50/30"
          : "border-slate-200 bg-white shadow-card hover:border-slate-300"
      }`}
    >
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="min-w-0 flex-1 space-y-2">
          <div className="flex flex-wrap items-center gap-2">
            <Badge className={sev.badge}>
              <span className={`h-1.5 w-1.5 rounded-full ${sev.dot}`} />
              {sev.label}
            </Badge>
            <Badge className="border-slate-200 bg-slate-100 text-slate-700 capitalize">
              {issue.category.replace("_", " ")}
            </Badge>
            <Badge className="border-slate-200 bg-slate-50 font-mono text-slate-700">
              Line {issue.line_start}
              {issue.line_end > issue.line_start ? `–${issue.line_end}` : ""}
            </Badge>
            {issue.cwe_id && (
              <Badge className="border-amber-200 bg-amber-50 font-mono text-amber-800">
                <ShieldAlert className="h-3 w-3" />
                {issue.cwe_id}
              </Badge>
            )}
          </div>

          <h4 className="text-sm font-semibold text-slate-900 sm:text-base">
            {issue.title}
          </h4>
        </div>

        {onToggleResolve && (
          <button
            type="button"
            disabled={updating}
            onClick={() => onToggleResolve(issue.id, !issue.is_resolved)}
            className={`inline-flex items-center gap-1.5 rounded-lg border px-3 py-1.5 text-xs font-semibold transition disabled:opacity-50 ${
              issue.is_resolved
                ? "border-emerald-200 bg-emerald-50 text-emerald-700 hover:bg-emerald-100"
                : "border-slate-200 bg-white text-slate-700 hover:border-blue-300 hover:bg-blue-50 hover:text-blue-700"
            }`}
          >
            {issue.is_resolved ? (
              <>
                <CheckCircle2 className="h-3.5 w-3.5" />
                Resolved
              </>
            ) : (
              <>
                <Circle className="h-3.5 w-3.5" />
                Mark Resolved
              </>
            )}
          </button>
        )}
      </div>

      <div className="mt-3 space-y-3 text-xs leading-relaxed text-slate-600 sm:text-sm">
        <p>{issue.description}</p>
        <div className="grid gap-3 rounded-xl border border-slate-200 bg-slate-50 p-3.5 sm:grid-cols-2">
          <div>
            <p className="text-[11px] font-semibold uppercase tracking-wider text-slate-500">
              Technical Impact
            </p>
            <p className="mt-1 text-xs text-slate-700">{issue.impact}</p>
          </div>
          <div>
            <p className="text-[11px] font-semibold uppercase tracking-wider text-blue-700">
              AI Recommendation
            </p>
            <p className="mt-1 text-xs text-slate-700">{issue.suggestion}</p>
          </div>
        </div>

        {(issue.code_snippet || issue.fixed_snippet) && (
          <div className="grid gap-3 lg:grid-cols-2">
            {issue.code_snippet && (
              <div className="overflow-x-auto rounded-xl border border-rose-200 bg-rose-50/60 p-3.5">
                <p className="mb-1.5 text-[11px] font-semibold uppercase tracking-wider text-rose-700">
                  Original Snippet
                </p>
                <pre className="code-font whitespace-pre-wrap text-xs text-rose-950">
                  {issue.code_snippet}
                </pre>
              </div>
            )}
            {issue.fixed_snippet && (
              <div className="overflow-x-auto rounded-xl border border-emerald-200 bg-emerald-50/60 p-3.5">
                <p className="mb-1.5 text-[11px] font-semibold uppercase tracking-wider text-emerald-700">
                  Corrected Snippet
                </p>
                <pre className="code-font whitespace-pre-wrap text-xs text-emerald-950">
                  {issue.fixed_snippet}
                </pre>
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  );
}
