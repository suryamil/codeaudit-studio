import { Link } from "react-router-dom";
import {
  ArrowRight,
  BarChart3,
  Bug,
  CheckCircle2,
  Code2,
  Cpu,
  FileDiff,
  Lock,
  ShieldCheck,
  Sparkles,
  Upload,
} from "lucide-react";
import { useAuth } from "../context/AuthContext";

const FEATURES = [
  {
    icon: Cpu,
    title: "Deterministic Static & AST Analysis",
    description:
      "Extracts lines of code, cyclomatic complexity, nesting depth, function counts, and Python AST syntax validity before AI inspection.",
  },
  {
    icon: Bug,
    title: "Deep Bug & Logic Defect Detection",
    description:
      "Identifies runtime edge cases, off-by-one loops, null dereferences, resource leaks, and unhandled exceptions with exact line ranges.",
  },
  {
    icon: Lock,
    title: "Security & CWE Auditing",
    description:
      "Flags SQL injection, unsafe eval, hardcoded secrets, and insecure defaults mapped directly to standard CWE identifiers.",
  },
  {
    icon: FileDiff,
    title: "Automated Code Correction",
    description:
      "Generates complete, production-ready refactored code with side-by-side Monaco diff inspection, one-click apply, and file download.",
  },
  {
    icon: Code2,
    title: "Multi-Language Monaco Workbench",
    description:
      "Edit or upload Python, JavaScript, TypeScript, Java, C++, C, C#, Go, Rust, PHP, and SQL files in an IDE-grade editor.",
  },
  {
    icon: BarChart3,
    title: "Quality Telemetry & History",
    description:
      "Persists every audit to MySQL and tracks quality scores, security trends, and issue resolution progress over time.",
  },
];

const WORKFLOW_STEPS = [
  {
    step: "01",
    icon: Upload,
    title: "Submit or Upload Source Code",
    description:
      "Paste code into the Monaco editor or upload a source file and choose your programming language.",
  },
  {
    step: "02",
    icon: Cpu,
    title: "Static Complexity Extraction",
    description:
      "The FastAPI backend computes cyclomatic complexity, nesting depth, comment density, and syntax checks.",
  },
  {
    step: "03",
    icon: Sparkles,
    title: "Gemini AI Semantic Inspection",
    description:
      "Google Gemini evaluates 6 quality dimensions, isolates bugs and CWE vulnerabilities, and synthesizes a clean fix.",
  },
  {
    step: "04",
    icon: CheckCircle2,
    title: "Compare, Apply & Track",
    description:
      "Review line-by-line explanations, compare side-by-side diffs, apply or download corrections, and track metrics.",
  },
];

export function LandingPage() {
  const { isAuthenticated } = useAuth();

  return (
    <div className="min-h-screen bg-workspace text-slate-900">
      {/* Top Navigation */}
      <header className="sticky top-0 z-40 border-b border-navy-800 bg-navy-900 text-white">
        <div className="mx-auto flex h-16 max-w-7xl items-center justify-between gap-2 px-4 sm:px-6 lg:px-8">
          <Link to="/" className="flex shrink-0 items-center gap-2">
            <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-blue-600 text-white sm:h-9 sm:w-9">
              <ShieldCheck className="h-4 w-4 sm:h-5 sm:w-5" />
            </div>
            <span className="whitespace-nowrap text-sm font-bold tracking-tight text-white sm:text-base">
              CodeAudit Studio
            </span>
          </Link>

          <nav className="hidden items-center gap-7 text-sm font-medium text-slate-300 md:flex">
            <a href="#features" className="transition hover:text-white">
              Features
            </a>
            <a href="#how-it-works" className="transition hover:text-white">
              How It Works
            </a>
          </nav>

          <div className="flex shrink-0 items-center gap-2 sm:gap-3">
            {isAuthenticated ? (
              <Link
                to="/dashboard"
                className="inline-flex items-center gap-1.5 whitespace-nowrap rounded-lg bg-blue-600 px-3 py-2 text-xs font-semibold text-white transition hover:bg-blue-500 sm:px-4 sm:text-sm"
              >
                Open Dashboard
                <ArrowRight className="h-4 w-4" />
              </Link>
            ) : (
              <>
                <Link
                  to="/login"
                  className="whitespace-nowrap rounded-lg px-2.5 py-2 text-xs font-medium text-slate-200 transition hover:bg-navy-800 hover:text-white sm:px-3.5 sm:text-sm"
                >
                  Sign In
                </Link>
                <Link
                  to="/register"
                  className="inline-flex items-center gap-1.5 whitespace-nowrap rounded-lg bg-blue-600 px-3 py-2 text-xs font-semibold text-white transition hover:bg-blue-500 sm:px-4 sm:text-sm"
                >
                  Get Started
                  <ArrowRight className="h-3.5 w-3.5 sm:h-4 sm:w-4" />
                </Link>
              </>
            )}
          </div>
        </div>
      </header>

      {/* Hero Section */}
      <section className="border-b border-slate-200 bg-white">
        <div className="mx-auto grid max-w-7xl items-center gap-12 px-4 py-16 sm:px-6 lg:grid-cols-12 lg:px-8 lg:py-24">
          <div className="space-y-6 lg:col-span-6">
            <div className="inline-flex items-center gap-2 rounded-full border border-blue-200 bg-blue-50 px-3 py-1 text-xs font-semibold text-blue-700">
              <Sparkles className="h-3.5 w-3.5" />
              AI-Powered Intelligent Source Code Quality Assessment
            </div>

            <h1 className="text-3xl font-extrabold tracking-tight text-slate-900 sm:text-5xl sm:leading-[1.12]">
              Detect Bugs, Score Quality &{" "}
              <span className="text-blue-600">Automate Code Repair</span>
            </h1>

            <p className="max-w-xl text-base leading-relaxed text-slate-600 sm:text-lg">
              CodeAudit Studio combines deterministic static complexity analysis with
              Google Gemini AI to assess maintainability, catch security flaws, and
              generate side-by-side verified code corrections.
            </p>

            <div className="flex flex-wrap items-center gap-3 pt-2">
              <Link
                to={isAuthenticated ? "/dashboard" : "/register"}
                className="inline-flex items-center gap-2 rounded-xl bg-blue-600 px-6 py-3 text-sm font-semibold text-white shadow-sm transition-all duration-200 hover:-translate-y-0.5 hover:bg-blue-700 hover:shadow-md"
              >
                {isAuthenticated ? "Go to Dashboard" : "Get Started"}
                <ArrowRight className="h-4 w-4" />
              </Link>
              <Link
                to={isAuthenticated ? "/analyze" : "/login"}
                className="inline-flex items-center gap-2 rounded-xl border border-slate-300 bg-white px-6 py-3 text-sm font-semibold text-slate-800 transition hover:border-slate-400 hover:bg-slate-50"
              >
                {isAuthenticated ? "Analyze Source Code" : "Sign In"}
              </Link>
            </div>
          </div>

          {/* Product Preview Card */}
          <div className="lg:col-span-6">
            <div className="overflow-hidden rounded-2xl border border-slate-200 bg-slate-50 shadow-xl">
              <div className="flex items-center justify-between border-b border-slate-200 bg-navy-900 px-4 py-3 text-xs text-slate-300">
                <div className="flex items-center gap-2">
                  <span className="h-2.5 w-2.5 rounded-full bg-rose-400" />
                  <span className="h-2.5 w-2.5 rounded-full bg-amber-400" />
                  <span className="h-2.5 w-2.5 rounded-full bg-emerald-400" />
                  <span className="ml-2 font-mono text-slate-200">
                    order_service.py — Automated Correction
                  </span>
                </div>
                <span className="rounded bg-blue-600/30 px-2 py-0.5 text-[11px] font-semibold text-blue-200">
                  CWE-89 Fixed
                </span>
              </div>

              <div className="grid divide-y divide-slate-200 sm:grid-cols-2 sm:divide-x sm:divide-y-0">
                <div className="bg-white p-4">
                  <p className="mb-2 text-[11px] font-semibold uppercase tracking-wider text-rose-600">
                    Original Code
                  </p>
                  <pre className="code-font whitespace-pre-wrap break-words text-xs leading-relaxed text-slate-700">
{`query = f"SELECT * FROM orders
  WHERE user_id = '{user_id}'"
cursor.execute(query)
return total / len(rows)`}
                  </pre>
                </div>
                <div className="bg-emerald-50/40 p-4">
                  <p className="mb-2 text-[11px] font-semibold uppercase tracking-wider text-emerald-700">
                    AI-Corrected Code
                  </p>
                  <pre className="code-font whitespace-pre-wrap break-words text-xs leading-relaxed text-slate-800">
{`cursor.execute(
  "SELECT * FROM orders WHERE user_id = ?",
  (user_id,)
)
avg = total / len(rows) if rows else 0.0`}
                  </pre>
                </div>
              </div>

              <div className="flex flex-wrap items-center justify-between gap-3 border-t border-slate-200 bg-white px-4 py-3 text-xs">
                <div className="flex items-center gap-4">
                  <span className="font-semibold text-slate-700">
                    Quality Score:{" "}
                    <span className="text-emerald-600">94 / 100</span>
                  </span>
                  <span className="text-slate-500">Complexity: 3</span>
                </div>
                <span className="font-medium text-blue-600">
                  2 Bugs & 1 Security Issue Resolved
                </span>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Features Section */}
      <section id="features" className="scroll-mt-16 mx-auto max-w-7xl px-4 py-16 sm:px-6 lg:px-8 lg:py-20">
        <div className="mx-auto max-w-2xl text-center">
          <p className="text-xs font-bold uppercase tracking-widest text-blue-600">
            Capabilities
          </p>
          <h2 className="mt-2 text-2xl font-bold tracking-tight text-slate-900 sm:text-3xl">
            Built for End-to-End Code Quality Engineering
          </h2>
          <p className="mt-3 text-sm text-slate-600 sm:text-base">
            Every scan pairs fast static metrics with structured AI reasoning and
            persistent MySQL reporting.
          </p>
        </div>

        <div className="mt-12 grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
          {FEATURES.map(({ icon: Icon, title, description }) => (
            <div
              key={title}
              className="rounded-2xl border border-slate-200 bg-white p-6 shadow-card transition-all duration-200 hover:-translate-y-1 hover:border-blue-200 hover:shadow-md"
            >
              <div className="mb-4 flex h-11 w-11 items-center justify-center rounded-xl border border-blue-100 bg-blue-50 text-blue-600">
                <Icon className="h-5 w-5" />
              </div>
              <h3 className="text-base font-semibold text-slate-900">{title}</h3>
              <p className="mt-2 text-sm leading-relaxed text-slate-600">
                {description}
              </p>
            </div>
          ))}
        </div>
      </section>

      {/* How It Works Section */}
      <section id="how-it-works" className="scroll-mt-16 border-t border-slate-200 bg-white py-16 lg:py-20">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
          <div className="mx-auto max-w-2xl text-center">
            <p className="text-xs font-bold uppercase tracking-widest text-blue-600">
              How It Works
            </p>
            <h2 className="mt-2 text-2xl font-bold tracking-tight text-slate-900 sm:text-3xl">
              From Raw Source Code to Verified Patch in Four Steps
            </h2>
          </div>

          <div className="mt-12 grid gap-6 sm:grid-cols-2 lg:grid-cols-4">
            {WORKFLOW_STEPS.map(({ step, icon: Icon, title, description }) => (
              <div
                key={step}
                className="relative rounded-2xl border border-slate-200 bg-slate-50 p-6 transition-all duration-200 hover:border-blue-200 hover:bg-white hover:shadow-md"
              >
                <div className="mb-4 flex items-center justify-between">
                  <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-navy-900 text-white">
                    <Icon className="h-5 w-5" />
                  </div>
                  <span className="font-mono text-sm font-bold text-blue-600">
                    {step}
                  </span>
                </div>
                <h3 className="text-base font-semibold text-slate-900">{title}</h3>
                <p className="mt-2 text-sm leading-relaxed text-slate-600">
                  {description}
                </p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* Footer */}
      <footer className="border-t border-navy-800 bg-navy-900 py-8 text-slate-400">
        <div className="mx-auto flex max-w-7xl flex-col items-center justify-between gap-4 px-4 text-xs sm:flex-row sm:px-6 lg:px-8">
          <div className="flex items-center gap-2 text-slate-200">
            <ShieldCheck className="h-4 w-4 text-blue-400" />
            <span className="font-semibold">CodeAudit Studio</span>
            <span className="text-slate-400">
              — AI-Powered Source Code Quality & Bug Correction System
            </span>
          </div>
          <div className="flex items-center gap-5">
            <Link to="/login" className="hover:text-white">
              Sign In
            </Link>
            <Link to="/register" className="hover:text-white">
              Create Account
            </Link>
          </div>
        </div>
      </footer>
    </div>
  );
}
