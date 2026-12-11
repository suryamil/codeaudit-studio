import { useRef, useState } from "react";
import Editor from "@monaco-editor/react";
import { Eraser, FileCode2, Moon, RotateCcw, Sun, Upload } from "lucide-react";
import { getLanguageMeta } from "../../utils/languages";

const EXTENSION_MAP = {
  py: "python",
  js: "javascript",
  jsx: "javascript",
  ts: "typescript",
  tsx: "typescript",
  java: "java",
  cpp: "cpp",
  cc: "cpp",
  c: "c",
  cs: "csharp",
  go: "go",
  rs: "rust",
  php: "php",
  sql: "sql",
};

export function CodeEditorPanel({
  value,
  onChange,
  language,
  filename,
  onLanguageAutoDetect,
  onFilenameChange,
  onFileSelected,
  onUploadError,
  onClear,
  onReset,
  height = "460px",
  readOnly = false,
}) {
  const fileInputRef = useRef(null);
  const [editorTheme, setEditorTheme] = useState("vs");
  const langMeta = getLanguageMeta(language);
  const lineCount = value ? value.split("\n").length : 0;

  const handleFileUpload = async (event) => {
    const file = event.target.files?.[0];
    if (!file) return;

    const maxBytes = 512 * 1024;
    if (file.size === 0) {
      onUploadError?.("Uploaded file is empty.");
      event.target.value = "";
      return;
    }
    if (file.size > maxBytes) {
      onUploadError?.("Uploaded file exceeds the 512 KB size limit.");
      event.target.value = "";
      return;
    }

    const ext = file.name.split(".").pop()?.toLowerCase();
    if (!ext || (!EXTENSION_MAP[ext] && ext !== "txt")) {
      onUploadError?.(
        `Unsupported file extension '.${ext || ""}'. Upload a supported source code file.`
      );
      event.target.value = "";
      return;
    }

    const text = await file.text();
    onChange(text);
    onFileSelected?.(file);
    if (onFilenameChange) {
      onFilenameChange(file.name);
    }
    if (ext && EXTENSION_MAP[ext] && onLanguageAutoDetect) {
      onLanguageAutoDetect(EXTENSION_MAP[ext]);
    } else if (onLanguageAutoDetect) {
      onLanguageAutoDetect("auto");
    }
    event.target.value = "";
  };

  return (
    <div className="overflow-hidden rounded-xl border border-slate-200 bg-white shadow-card">
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-200 bg-slate-50 px-4 py-2.5">
        <div className="flex items-center gap-2 text-xs text-slate-700">
          <FileCode2 className="h-4 w-4 text-blue-600" />
          <span className="font-mono font-semibold text-slate-900">{filename}</span>
          <span className="rounded-md border border-slate-200 bg-white px-2 py-0.5 text-[11px] font-medium text-slate-600">
            {langMeta.label}
          </span>
          <span className="hidden text-slate-500 sm:inline">• {lineCount} lines</span>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() =>
              setEditorTheme((prev) => (prev === "vs" ? "vs-dark" : "vs"))
            }
            className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-2.5 py-1 text-xs font-medium text-slate-700 transition hover:border-slate-300 hover:bg-slate-100"
            title="Toggle editor theme"
          >
            {editorTheme === "vs" ? (
              <>
                <Moon className="h-3.5 w-3.5 text-slate-500" />
                Dark Editor
              </>
            ) : (
              <>
                <Sun className="h-3.5 w-3.5 text-amber-500" />
                Light Editor
              </>
            )}
          </button>

          {!readOnly && (
            <>
              <input
                ref={fileInputRef}
                type="file"
                accept=".py,.js,.jsx,.ts,.tsx,.java,.cpp,.c,.cs,.go,.rs,.php,.sql,.txt"
                onChange={handleFileUpload}
                className="hidden"
              />
              <button
                type="button"
                onClick={() => fileInputRef.current?.click()}
                className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-2.5 py-1 text-xs font-medium text-slate-700 transition hover:border-blue-300 hover:bg-blue-50 hover:text-blue-700"
              >
                <Upload className="h-3.5 w-3.5" />
                Upload Source
              </button>
              {onClear && (
                <button
                  type="button"
                  onClick={onClear}
                  className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-2.5 py-1 text-xs font-medium text-slate-700 transition hover:border-rose-200 hover:bg-rose-50 hover:text-rose-700"
                >
                  <Eraser className="h-3.5 w-3.5" />
                  Clear
                </button>
              )}
              {onReset && (
                <button
                  type="button"
                  onClick={onReset}
                  className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-2.5 py-1 text-xs font-medium text-slate-700 transition hover:border-slate-300 hover:bg-slate-100"
                >
                  <RotateCcw className="h-3.5 w-3.5" />
                  Reset
                </button>
              )}
            </>
          )}
        </div>
      </div>

      <Editor
        height={height}
        language={langMeta.monaco}
        value={value}
        onChange={(nextValue) => onChange(nextValue ?? "")}
        theme={editorTheme}
        options={{
          readOnly,
          minimap: { enabled: false },
          fontSize: 13,
          fontFamily: "'JetBrains Mono', monospace",
          lineNumbersMinChars: 3,
          scrollBeyondLastLine: false,
          automaticLayout: true,
          padding: { top: 14, bottom: 14 },
          renderLineHighlight: "line",
          tabSize: 4,
          wordWrap: "on",
        }}
      />
    </div>
  );
}
