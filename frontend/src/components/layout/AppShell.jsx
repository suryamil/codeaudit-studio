import { useEffect, useState } from "react";
import { Link, NavLink, Outlet, useNavigate } from "react-router-dom";
import {
  Activity,
  ClipboardCheck,
  Code2,
  Database,
  FileDiff,
  History,
  LayoutDashboard,
  LogOut,
  Menu,
  Settings,
  ShieldCheck,
  Sparkles,
  X,
} from "lucide-react";
import { useAuth } from "../../context/AuthContext";
import { analysisService } from "../../services/analysisService";

const NAV_ITEMS = [
  { to: "/dashboard", label: "Dashboard", icon: LayoutDashboard },
  { to: "/analyze", label: "Code Analysis", icon: Code2 },
  { to: "/results", label: "Analysis Results", icon: ClipboardCheck },
  { to: "/corrections", label: "Automated Correction", icon: FileDiff },
  { to: "/history", label: "Analysis History", icon: History },
  { to: "/settings", label: "Profile & Settings", icon: Settings },
];

export function AppShell() {
  const { user, logout } = useAuth();
  const navigate = useNavigate();
  const [mobileOpen, setMobileOpen] = useState(false);
  const [health, setHealth] = useState(null);

  useEffect(() => {
    let active = true;
    analysisService
      .getSystemHealth()
      .then((data) => {
        if (active) setHealth(data);
      })
      .catch(() => {
        if (active) setHealth(null);
      });
    return () => {
      active = false;
    };
  }, []);

  const handleLogout = () => {
    logout();
    navigate("/login");
  };

  const mysqlConnected = health?.services?.mysql?.connected;
  const geminiConfigured = health?.services?.gemini_ai?.configured;

  const sidebarContent = (
    <div className="flex h-full flex-col justify-between bg-navy-900 text-slate-100">
      <div>
        <div className="flex h-16 items-center justify-between border-b border-navy-800 px-5">
          <Link
            to="/"
            onClick={() => setMobileOpen(false)}
            className="flex items-center gap-2.5 transition hover:opacity-90"
          >
            <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-blue-600 text-white shadow-sm">
              <ShieldCheck className="h-5 w-5" />
            </div>
            <div>
              <p className="text-sm font-bold tracking-tight text-white">
                CodeAudit Studio
              </p>
              <p className="text-[11px] text-slate-400">Quality & Repair Suite</p>
            </div>
          </Link>
          <button
            type="button"
            onClick={() => setMobileOpen(false)}
            className="rounded-md p-1 text-slate-400 hover:bg-navy-800 hover:text-white lg:hidden"
            aria-label="Close navigation menu"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <div className="px-3 py-4">
          <p className="mb-2 px-3 text-[10px] font-semibold uppercase tracking-widest text-slate-400">
            Workspace
          </p>
          <nav className="space-y-1">
            {NAV_ITEMS.map(({ to, label, icon: Icon }) => (
              <NavLink
                key={to}
                to={to}
                onClick={() => setMobileOpen(false)}
                className={({ isActive }) =>
                  `group flex items-center gap-3 rounded-lg px-3 py-2.5 text-sm font-medium transition-all duration-150 ${
                    isActive
                      ? "bg-blue-600 text-white shadow-sm"
                      : "text-slate-300 hover:bg-navy-800 hover:text-white"
                  }`
                }
              >
                <Icon className="h-4 w-4 shrink-0" />
                <span>{label}</span>
              </NavLink>
            ))}
          </nav>
        </div>
      </div>

      <div className="space-y-3 border-t border-navy-800 p-4">
        <div className="rounded-xl border border-navy-800 bg-navy-950/60 p-3 text-xs">
          <div className="mb-2 flex items-center gap-1.5 font-semibold text-slate-200">
            <Activity className="h-3.5 w-3.5 text-blue-400" />
            <span>Engine Diagnostics</span>
          </div>
          <div className="space-y-1.5 text-[11px]">
            <div className="flex items-center justify-between">
              <span className="flex items-center gap-1.5 text-slate-400">
                <Database className="h-3 w-3" /> MySQL
              </span>
              <span
                className={
                  mysqlConnected === true
                    ? "font-semibold text-emerald-400"
                    : mysqlConnected === false
                      ? "font-semibold text-rose-400"
                      : "text-slate-400"
                }
              >
                {mysqlConnected === true
                  ? "Connected"
                  : mysqlConnected === false
                    ? "Offline"
                    : "Checking..."}
              </span>
            </div>
            <div className="flex items-center justify-between">
              <span className="flex items-center gap-1.5 text-slate-400">
                <Sparkles className="h-3 w-3" /> Gemini AI
              </span>
              <span
                className={
                  geminiConfigured === true
                    ? "font-semibold text-emerald-400"
                    : geminiConfigured === false
                      ? "font-semibold text-amber-400"
                      : "text-slate-400"
                }
              >
                {geminiConfigured === true
                  ? "Ready"
                  : geminiConfigured === false
                    ? "Key Missing"
                    : "Checking..."}
              </span>
            </div>
          </div>
        </div>

        <div className="flex items-center justify-between gap-2 rounded-xl border border-navy-800 bg-navy-800/60 px-3 py-2.5">
          <div className="min-w-0">
            <p className="truncate text-xs font-semibold text-white">
              {user?.full_name || "Developer"}
            </p>
            <p className="truncate text-[11px] text-slate-400">{user?.email}</p>
          </div>
          <button
            type="button"
            onClick={handleLogout}
            className="rounded-lg p-1.5 text-slate-400 transition hover:bg-rose-500/20 hover:text-rose-300"
            title="Sign out"
            aria-label="Sign out"
          >
            <LogOut className="h-4 w-4" />
          </button>
        </div>
      </div>
    </div>
  );

  return (
    <div className="flex min-h-screen bg-workspace text-slate-900">
      {/* Desktop Navy Sidebar */}
      <aside className="hidden w-64 shrink-0 border-r border-navy-800 lg:block">
        <div className="sticky top-0 h-screen">{sidebarContent}</div>
      </aside>

      {/* Mobile Drawer */}
      {mobileOpen && (
        <div className="fixed inset-0 z-50 flex lg:hidden">
          <div
            className="fixed inset-0 bg-slate-900/50 backdrop-blur-sm"
            onClick={() => setMobileOpen(false)}
          />
          <aside className="relative z-10 w-72 max-w-[85vw] shadow-2xl">
            {sidebarContent}
          </aside>
        </div>
      )}

      {/* White / Light Grey Workspace */}
      <div className="flex min-w-0 flex-1 flex-col">
        <header className="sticky top-0 z-30 flex h-14 items-center justify-between border-b border-slate-200 bg-white/95 px-4 backdrop-blur lg:hidden">
          <button
            type="button"
            onClick={() => setMobileOpen(true)}
            className="rounded-lg p-1.5 text-slate-700 hover:bg-slate-100"
            aria-label="Open navigation menu"
          >
            <Menu className="h-5 w-5" />
          </button>
          <span className="text-sm font-bold text-slate-900">
            CodeAudit Studio
          </span>
          <div className="w-8" />
        </header>

        <main className="mx-auto w-full max-w-[1400px] flex-1 p-4 sm:p-6 lg:p-8">
          <Outlet />
        </main>
      </div>
    </div>
  );
}
