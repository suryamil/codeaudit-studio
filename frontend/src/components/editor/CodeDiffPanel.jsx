import { useState } from "react";
import { DiffEditor } from "@monaco-editor/react";
import {
  Check,
  CheckCheck,
  Copy,
  Download,
  GitCompare,
  Moon,
  RefreshCw,
  Sun,
} from "lucide-react";
import { getLanguageMeta } from "../../utils/languages";

export function CodeDiffPanel({
  originalCode,
  correctedCode,
  language,
  filename = "fixed_code.txt",
  modifiedLinesCount = 0,
  onApplyCorrection,
  onRegenerateCorrection,
  applying = false,
  regenerating = false,
  isApplied = false,
  disableApply = false,
}) {
  const [copied, setCopied] = useState(false);
  const [inlineView, setInlineView] = useState(false);
  const [editorTheme, setEditorTheme] = useState("vs");
  const langMeta = getLanguageMeta(language);

  const handleCopy = async () => {
    if (!correctedCode) return;
    await navigator.clipboard.writeText(correctedCode);
    setCopied(true);
    setTimeout(() => setCopied(false), 1800);
  };

  const handleDownload = () => {
    if (!correctedCode) return;
    const blob = new Blob([correctedCode], { type: "text/plain;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = `fixed_${filename}`;
    document.body.appendChild(link);
    link.click();
    link.remove();
    URL.revokeObjectURL(url);
  };

  if (!correctedCode) {
    return (
      <div className="rounded-xl border border-slate-200 bg-white p-6 text-sm text-slate-600 shadow-card">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <p>
            No automated correction has been generated for this audit yet.
          </p>
          {onRegenerateCorrection && (
            <button
              type="button"
              disabled={regenerating}
              onClick={onRegenerateCorrection}
              className="inline-flex items-center gap-2 rounded-xl bg-blue-600 px-4 py-2 text-xs font-semibold text-white transition hover:bg-blue-700 disabled:opacity-60"
            >
              <RefreshCw className={`h-3.5 w-3.5 ${regenerating ? "animate-spin" : ""}`} />
              {regenerating ? "Generating Correction..." : "Generate AI Correction"}
            </button>
          )}
        </div>
      </div>
    );
  }

  return (
    <div className="overflow-hidden rounded-xl border border-slate-200 bg-white shadow-card">
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-200 bg-slate-50 px-4 py-3">
        <div className="flex items-center gap-2 text-xs text-slate-700">
          <GitCompare className="h-4 w-4 text-blue-600" />
          <span className="font-semibold text-slate-900">
            Side-by-Side Comparison (Original vs. Corrected)
          </span>
          {modifiedLinesCount > 0 && (
            <span className="rounded-md border border-blue-200 bg-blue-50 px-2 py-0.5 text-[11px] font-semibold text-blue-700">
              {modifiedLinesCount} modified line{modifiedLinesCount === 1 ? "" : "s"}
            </span>
          )}
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() =>
              setEditorTheme((prev) => (prev === "vs" ? "vs-dark" : "vs"))
            }
            className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-medium text-slate-700 transition hover:bg-slate-100"
          >
            {editorTheme === "vs" ? (
              <>
                <Moon className="h-3.5 w-3.5 text-slate-500" />
                Dark
              </>
            ) : (
              <>
                <Sun className="h-3.5 w-3.5 text-amber-500" />
                Light
              </>
            )}
          </button>

          <button
            type="button"
            onClick={() => setInlineView((prev) => !prev)}
            className="rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-medium text-slate-700 transition hover:bg-slate-100"
          >
            {inlineView ? "Side-by-Side" : "Unified View"}
          </button>

          {onRegenerateCorrection && (
            <button
              type="button"
              disabled={regenerating}
              onClick={onRegenerateCorrection}
              className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-medium text-slate-700 transition hover:bg-slate-100 disabled:opacity-60"
            >
              <RefreshCw className={`h-3.5 w-3.5 ${regenerating ? "animate-spin" : ""}`} />
              {regenerating ? "Regenerating..." : "Regenerate Fix"}
            </button>
          )}

          <button
            type="button"
            onClick={handleCopy}
            className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-medium text-slate-700 transition hover:bg-slate-100"
          >
            {copied ? (
              <>
                <Check className="h-3.5 w-3.5 text-emerald-600" />
                Copied
              </>
            ) : (
              <>
                <Copy className="h-3.5 w-3.5" />
                Copy Corrected Code
              </>
            )}
          </button>

          {onApplyCorrection && (
            <button
              type="button"
              disabled={applying || disableApply}
              onClick={onApplyCorrection}
              className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-semibold transition disabled:cursor-not-allowed disabled:opacity-50 ${
                isApplied
                  ? "border border-emerald-200 bg-emerald-50 text-emerald-700 hover:bg-emerald-100"
                  : "bg-navy-900 text-white hover:bg-navy-800"
              }`}
            >
              <CheckCheck className="h-3.5 w-3.5" />
              {applying
                ? "Applying..."
                : isApplied
                  ? "Applied & Load in Editor"
                  : "Apply Correction"}
            </button>
          )}

          <button
            type="button"
            onClick={handleDownload}
            className="inline-flex items-center gap-1.5 rounded-lg bg-blue-600 px-3 py-1.5 text-xs font-semibold text-white transition hover:bg-blue-700"
          >
            <Download className="h-3.5 w-3.5" />
            Download Corrected Code
          </button>
        </div>
      </div>

      <DiffEditor
        height="480px"
        language={langMeta.monaco}
        original={originalCode}
        modified={correctedCode}
        keepCurrentOriginalModel={true}
        keepCurrentModifiedModel={true}
        theme={editorTheme}
        options={{
          readOnly: true,
          renderSideBySide: !inlineView,
          minimap: { enabled: false },
          fontSize: 13,
          fontFamily: "'JetBrains Mono', monospace",
          scrollBeyondLastLine: false,
          automaticLayout: true,
          padding: { top: 12, bottom: 12 },
        }}
      />
    </div>
  );
}
