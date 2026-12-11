import { useCallback, useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { ArrowUpRight, FileDiff, FileDown, History, Search, Trash2 } from "lucide-react";
import { analysisService } from "../services/analysisService";
import { AlertBanner } from "../components/common/AlertBanner";
import { EmptyState } from "../components/common/EmptyState";
import { extractApiError, formatDateTime, getScoreTone } from "../utils/formatters";
import { SUPPORTED_LANGUAGES } from "../utils/languages";

export function HistoryPage() {
  const [items, setItems] = useState([]);
  const [total, setTotal] = useState(0);
  const [page, setPage] = useState(1);
  const pageSize = 10;

  const [search, setSearch] = useState("");
  const [language, setLanguage] = useState("");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [deletingId, setDeletingId] = useState(null);
  const [downloadingId, setDownloadingId] = useState(null);

  const loadHistory = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      const data = await analysisService.getHistory({
        page,
        pageSize,
        language,
        search,
      });
      setItems(data.items);
      setTotal(data.total);
    } catch (err) {
      setError(extractApiError(err, "Failed to load analysis history."));
    } finally {
      setLoading(false);
    }
  }, [page, language, search]);

  useEffect(() => {
    loadHistory();
  }, [loadHistory]);

  const handleDelete = async (analysisId) => {
    setDeletingId(analysisId);
    setNotice("");
    try {
      await analysisService.deleteAnalysis(analysisId);
      setNotice("Analysis report deleted.");
      await loadHistory();
    } catch (err) {
      setError(extractApiError(err, "Failed to delete analysis record."));
    } finally {
      setDeletingId(null);
    }
  };

  const totalPages = Math.max(1, Math.ceil(total / pageSize));

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-slate-900">
            Analysis History
          </h1>
          <p className="mt-1 text-sm text-slate-500">
            Browse past code quality reports, filter by language, and open detailed results or automated fixes.
          </p>
        </div>

        <Link
          to="/analyze"
          className="inline-flex items-center rounded-xl bg-blue-600 px-4 py-2 text-sm font-semibold text-white transition hover:bg-blue-700"
        >
          New Analysis
        </Link>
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

      <div className="flex flex-wrap items-center gap-3 rounded-xl border border-slate-200 bg-white p-4 shadow-card">
        <div className="relative min-w-[220px] flex-1">
          <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
          <input
            type="text"
            value={search}
            onChange={(e) => {
              setPage(1);
              setSearch(e.target.value);
            }}
            placeholder="Search by title or filename..."
            className="w-full rounded-xl border border-slate-200 bg-slate-50 py-2 pl-9 pr-3 text-sm text-slate-900 placeholder-slate-400 outline-none focus:border-blue-600 focus:bg-white"
          />
        </div>

        <select
          value={language}
          onChange={(e) => {
            setPage(1);
            setLanguage(e.target.value);
          }}
          className="rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-sm text-slate-900 outline-none focus:border-blue-600 focus:bg-white"
        >
          <option value="">All Languages</option>
          {SUPPORTED_LANGUAGES.map((lang) => (
            <option key={lang.id} value={lang.id}>
              {lang.label}
            </option>
          ))}
        </select>
      </div>

      {loading ? (
        <div className="h-64 animate-pulse rounded-xl bg-white" />
      ) : items.length === 0 ? (
        <EmptyState
          icon={History}
          title="No matching analyses found"
          description="Clear active filters or run a new code quality analysis to populate your history."
          action={
            <Link
              to="/analyze"
              className="inline-flex items-center rounded-xl bg-blue-600 px-4 py-2 text-sm font-semibold text-white hover:bg-blue-700"
            >
              Go to Code Analysis
            </Link>
          }
        />
      ) : (
        <div className="overflow-hidden rounded-xl border border-slate-200 bg-white shadow-card">
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs sm:text-sm">
              <thead className="border-b border-slate-200 bg-slate-50 text-slate-500">
                <tr>
                  <th className="px-4 py-3 font-semibold">Title & File</th>
                  <th className="px-4 py-3 font-semibold">Language</th>
                  <th className="px-4 py-3 font-semibold">Quality Score</th>
                  <th className="px-4 py-3 font-semibold">Issues</th>
                  <th className="px-4 py-3 font-semibold">Analysis Date</th>
                  <th className="px-4 py-3 text-right font-semibold">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {items.map((item) => (
                  <tr key={item.id} className="hover:bg-slate-50/80">
                    <td className="px-4 py-3.5">
                      <p className="font-semibold text-slate-900">{item.title}</p>
                      <p className="font-mono text-xs text-slate-500">
                        {item.filename} • {item.lines_of_code} LOC
                      </p>
                    </td>
                    <td className="px-4 py-3.5 font-medium uppercase text-slate-700">
                      {item.language}
                    </td>
                    <td className="px-4 py-3.5">
                      <span
                        className={`inline-flex rounded-md border px-2 py-0.5 text-xs font-bold ${getScoreTone(item.quality_score).bg} ${getScoreTone(item.quality_score).text} ${getScoreTone(item.quality_score).border}`}
                      >
                        {item.quality_score}%
                      </span>
                    </td>
                    <td className="px-4 py-3.5 text-slate-700">
                      {item.bug_count}
                      {item.critical_count > 0 && (
                        <span className="ml-1.5 rounded bg-rose-50 px-1.5 py-0.5 text-[11px] font-semibold text-rose-700">
                          {item.critical_count} crit
                        </span>
                      )}
                    </td>
                    <td className="px-4 py-3.5 text-xs text-slate-500">
                      {formatDateTime(item.created_at)}
                    </td>
                    <td className="px-4 py-3.5 text-right">
                      <div className="inline-flex items-center gap-2">
                        <Link
                          to={`/results/${item.id}`}
                          className="inline-flex items-center gap-1 rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-semibold text-slate-700 transition hover:border-blue-300 hover:bg-blue-50 hover:text-blue-700"
                        >
                          View Report <ArrowUpRight className="h-3.5 w-3.5" />
                        </Link>
                        <Link
                          to={`/corrections/${item.id}`}
                          className="inline-flex items-center gap-1 rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-medium text-slate-700 transition hover:bg-slate-100"
                          title="Open Automated Correction"
                        >
                          <FileDiff className="h-3.5 w-3.5 text-blue-600" />
                          Fix
                        </Link>
                        <button
                          type="button"
                          disabled={downloadingId === item.id}
                          onClick={async () => {
                            setDownloadingId(item.id);
                            setNotice("");
                            try {
                              await analysisService.downloadReportPdf(item.id);
                              setNotice(`Downloaded codeaudit_report_${item.id}.pdf`);
                            } catch (err) {
                              setError(extractApiError(err, "Failed to download PDF report."));
                            } finally {
                              setDownloadingId(null);
                            }
                          }}
                          className="inline-flex items-center gap-1 rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-medium text-slate-700 transition hover:bg-slate-100 disabled:opacity-50"
                          title="Download PDF Report"
                        >
                          <FileDown className="h-3.5 w-3.5 text-blue-600" />
                          PDF
                        </button>
                        <button
                          type="button"
                          disabled={deletingId === item.id}
                          onClick={() => handleDelete(item.id)}
                          className="rounded-lg border border-slate-200 bg-white p-1.5 text-slate-400 transition hover:border-rose-200 hover:bg-rose-50 hover:text-rose-600 disabled:opacity-50"
                          aria-label={`Delete ${item.title}`}
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          <div className="flex items-center justify-between border-t border-slate-200 px-4 py-3 text-xs text-slate-500">
            <span>
              Page {page} of {totalPages} ({total} total analyses)
            </span>
            <div className="flex items-center gap-2">
              <button
                type="button"
                disabled={page <= 1}
                onClick={() => setPage((p) => Math.max(1, p - 1))}
                className="rounded-lg border border-slate-200 bg-white px-3 py-1 font-medium text-slate-700 hover:bg-slate-50 disabled:opacity-40"
              >
                Previous
              </button>
              <button
                type="button"
                disabled={page >= totalPages}
                onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
                className="rounded-lg border border-slate-200 bg-white px-3 py-1 font-medium text-slate-700 hover:bg-slate-50 disabled:opacity-40"
              >
                Next
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
