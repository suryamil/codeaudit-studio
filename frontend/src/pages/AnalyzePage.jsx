import { useEffect, useState } from "react";
import { useLocation, useNavigate } from "react-router-dom";
import { FileCheck2, Play, Sparkles } from "lucide-react";
import { analysisService } from "../services/analysisService";
import { AlertBanner } from "../components/common/AlertBanner";
import { CodeEditorPanel } from "../components/editor/CodeEditorPanel";
import { extractApiError } from "../utils/formatters";
import {
  CODE_TEMPLATES,
  SUPPORTED_LANGUAGES,
  getLanguageMeta,
} from "../utils/languages";

export function AnalyzePage() {
  const navigate = useNavigate();
  const location = useLocation();

  const [title, setTitle] = useState("Order Query Security Audit");
  const [language, setLanguage] = useState("python");
  const [filename, setFilename] = useState("service.py");
  const [sourceCode, setSourceCode] = useState(CODE_TEMPLATES.python);
  const [uploadedFile, setUploadedFile] = useState(null);
  const [autoFix, setAutoFix] = useState(true);

  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");

  useEffect(() => {
    const incoming = location.state;
    if (incoming?.preloadedCode) {
      setSourceCode(incoming.preloadedCode);
      setUploadedFile(null);
      if (incoming.language) {
        const meta = getLanguageMeta(incoming.language);
        setLanguage(meta.id);
      }
      if (incoming.filename) setFilename(incoming.filename);
      if (incoming.title) setTitle(`${incoming.title} (Verified)`);
      setNotice(
        "Corrected code loaded into editor. Run analysis to verify quality improvements."
      );
    }
  }, [location.state]);

  const handleLanguageChange = (nextLang) => {
    setLanguage(nextLang);
    if (nextLang !== "auto" && !uploadedFile) {
      const meta = getLanguageMeta(nextLang);
      setFilename(meta.defaultFile);
    }
  };

  const handleEditorChange = (nextCode) => {
    setSourceCode(nextCode);
    // Once modified in the editor, submit the live editor buffer rather than the original File blob
    if (uploadedFile) {
      setUploadedFile(null);
    }
  };

  const handleFileSelected = (file) => {
    setUploadedFile(file);
    setTitle(`${file.name} Audit`);
    setError("");
    setNotice(
      `Loaded "${file.name}" (${Math.max(1, Math.round(file.size / 1024))} KB) for analysis.`
    );
  };

  const handleClear = () => {
    setSourceCode("");
    setUploadedFile(null);
    setError("");
    setNotice("");
  };

  const handleReset = () => {
    const activeLang = language === "auto" ? "python" : language;
    const template = CODE_TEMPLATES[activeLang] || CODE_TEMPLATES.python;
    const meta = getLanguageMeta(activeLang);
    setLanguage(activeLang);
    setSourceCode(template);
    setFilename(meta.defaultFile);
    setTitle(`${meta.label} Code Audit`);
    setUploadedFile(null);
    setError("");
    setNotice("Editor reset to starter sample.");
  };

  const handleAnalyze = async (event) => {
    event.preventDefault();
    setError("");
    setNotice("");

    if (!title.trim()) {
      setError("Please enter an analysis title.");
      return;
    }
    if (!sourceCode.trim()) {
      setError("Enter or upload source code before starting analysis.");
      return;
    }

    setSubmitting(true);
    try {
      const data = uploadedFile
        ? await analysisService.runAnalysisFile({
            file: uploadedFile,
            title: title.trim(),
            language,
            autoFix,
          })
        : await analysisService.runAnalysis({
            title: title.trim(),
            filename: filename.trim() || getLanguageMeta(language).defaultFile,
            language,
            sourceCode,
            autoFix,
          });
      navigate(`/results/${data.id}`);
    } catch (err) {
      setError(
        extractApiError(
          err,
          "Code analysis failed. Verify MySQL connection and GEMINI_API_KEY in backend/.env."
        )
      );
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold tracking-tight text-slate-900">
          Code Analysis Workspace
        </h1>
        <p className="mt-1 text-sm text-slate-500">
          Write or upload source code to evaluate quality, detect bugs and security risks, and generate automated fixes.
        </p>
      </div>

      {error && (
        <AlertBanner
          variant="error"
          title="Analysis Error"
          message={error}
          onDismiss={() => setError("")}
        />
      )}

      {notice && (
        <AlertBanner
          variant="info"
          message={notice}
          onDismiss={() => setNotice("")}
        />
      )}

      {submitting && (
        <div className="flex items-center gap-3 rounded-xl border border-blue-200 bg-blue-50 px-4 py-3 text-xs font-medium text-blue-900">
          <span className="h-4 w-4 animate-spin rounded-full border-2 border-blue-600 border-t-transparent" />
          <span>
            Running deterministic AST/security analysis and Google Gemini contextual review...
          </span>
        </div>
      )}

      <form
        onSubmit={handleAnalyze}
        className="space-y-4 rounded-2xl border border-slate-200 bg-white p-5 shadow-card"
      >
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          <div>
            <label className="mb-1.5 block text-xs font-semibold text-slate-700">
              Analysis Title
            </label>
            <input
              type="text"
              required
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="e.g. Payment Service Audit"
              className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-sm text-slate-900 outline-none transition focus:border-blue-600 focus:bg-white"
            />
          </div>

          <div>
            <label className="mb-1.5 block text-xs font-semibold text-slate-700">
              Programming Language
            </label>
            <select
              value={language}
              onChange={(e) => handleLanguageChange(e.target.value)}
              className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-sm text-slate-900 outline-none transition focus:border-blue-600 focus:bg-white"
            >
              <option value="auto">Auto-Detect Language</option>
              {SUPPORTED_LANGUAGES.map((lang) => (
                <option key={lang.id} value={lang.id}>
                  {lang.label}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="mb-1.5 block text-xs font-semibold text-slate-700">
              Filename
            </label>
            <input
              type="text"
              required
              value={filename}
              onChange={(e) => setFilename(e.target.value)}
              className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 font-mono text-sm text-slate-900 outline-none transition focus:border-blue-600 focus:bg-white"
            />
          </div>

          <div className="flex flex-col justify-end gap-2">
            <label className="flex cursor-pointer items-center gap-2 text-xs font-medium text-slate-600">
              <input
                type="checkbox"
                checked={autoFix}
                onChange={(e) => setAutoFix(e.target.checked)}
                className="h-4 w-4 rounded border-slate-300 text-blue-600 focus:ring-blue-500"
              />
              <span className="inline-flex items-center gap-1">
                <Sparkles className="h-3.5 w-3.5 text-blue-600" />
                Generate automated correction
              </span>
            </label>

            <button
              type="submit"
              disabled={submitting}
              className="inline-flex w-full items-center justify-center gap-2 rounded-xl bg-blue-600 px-4 py-2.5 text-sm font-semibold text-white shadow-sm transition-all duration-150 hover:bg-blue-700 disabled:cursor-not-allowed disabled:opacity-60"
            >
              {submitting ? (
                <>
                  <span className="h-4 w-4 animate-spin rounded-full border-2 border-white border-t-transparent" />
                  Analysing Code...
                </>
              ) : (
                <>
                  <Play className="h-4 w-4" />
                  Analyse Code
                </>
              )}
            </button>
          </div>
        </div>

        {uploadedFile && (
          <div className="flex items-center gap-2 rounded-lg border border-emerald-200 bg-emerald-50 px-3 py-2 text-xs font-medium text-emerald-800">
            <FileCheck2 className="h-4 w-4 text-emerald-600" />
            <span>
              Upload mode active: <span className="font-mono">{uploadedFile.name}</span> will be sent directly via multipart upload.
            </span>
          </div>
        )}

        <CodeEditorPanel
          value={sourceCode}
          onChange={handleEditorChange}
          language={language}
          filename={filename}
          onFilenameChange={setFilename}
          onLanguageAutoDetect={setLanguage}
          onFileSelected={handleFileSelected}
          onUploadError={(msg) => setError(msg)}
          onClear={handleClear}
          onReset={handleReset}
          height="480px"
        />
      </form>
    </div>
  );
}
