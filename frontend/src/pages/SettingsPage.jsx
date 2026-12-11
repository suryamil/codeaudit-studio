import { useEffect, useState } from "react";
import { Database, RefreshCw, Save, Sparkles, UserCheck } from "lucide-react";
import { useAuth } from "../context/AuthContext";
import { authService } from "../services/authService";
import { analysisService } from "../services/analysisService";
import { AlertBanner } from "../components/common/AlertBanner";
import { extractApiError } from "../utils/formatters";

export function SettingsPage() {
  const { user, refreshProfile } = useAuth();

  const [fullName, setFullName] = useState(user?.full_name || "");
  const [saving, setSaving] = useState(false);
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");
  const [health, setHealth] = useState(null);
  const [checkingHealth, setCheckingHealth] = useState(false);

  const fetchHealth = async () => {
    setCheckingHealth(true);
    try {
      const data = await analysisService.getSystemHealth();
      setHealth(data);
    } catch {
      setHealth(null);
    } finally {
      setCheckingHealth(false);
    }
  };

  useEffect(() => {
    fetchHealth();
  }, []);

  const handleSaveProfile = async (event) => {
    event.preventDefault();
    setMessage("");
    setError("");
    if (fullName.trim().length < 2) {
      setError("Full name must be at least 2 characters.");
      return;
    }

    setSaving(true);
    try {
      await authService.updateProfile({ fullName: fullName.trim() });
      await refreshProfile();
      setMessage("Profile updated successfully.");
    } catch (err) {
      setError(extractApiError(err, "Failed to update profile."));
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold tracking-tight text-slate-900">
          Profile & Settings
        </h1>
        <p className="mt-1 text-sm text-slate-500">
          Manage your developer account details and verify live backend connectivity.
        </p>
      </div>

      {error && (
        <AlertBanner variant="error" message={error} onDismiss={() => setError("")} />
      )}
      {message && (
        <AlertBanner variant="success" message={message} onDismiss={() => setMessage("")} />
      )}

      <div className="grid gap-6 lg:grid-cols-2">
        <form
          onSubmit={handleSaveProfile}
          className="space-y-4 rounded-xl border border-slate-200 bg-white p-6 shadow-card"
        >
          <div className="flex items-center gap-2">
            <UserCheck className="h-5 w-5 text-blue-600" />
            <h2 className="text-base font-bold text-slate-900">Developer Profile</h2>
          </div>

          <div>
            <label className="mb-1.5 block text-xs font-semibold text-slate-700">
              Full Name
            </label>
            <input
              type="text"
              required
              minLength={2}
              value={fullName}
              onChange={(e) => setFullName(e.target.value)}
              className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-sm text-slate-900 outline-none focus:border-blue-600 focus:bg-white"
            />
          </div>

          <div>
            <label className="mb-1.5 block text-xs font-semibold text-slate-700">
              Email Address
            </label>
            <input
              type="email"
              disabled
              value={user?.email || ""}
              className="w-full cursor-not-allowed rounded-xl border border-slate-200 bg-slate-100 px-3 py-2 text-sm text-slate-500"
            />
          </div>

          <div>
            <label className="mb-1.5 block text-xs font-semibold text-slate-700">
              Role
            </label>
            <input
              type="text"
              disabled
              value={user?.role || "developer"}
              className="w-full cursor-not-allowed rounded-xl border border-slate-200 bg-slate-100 px-3 py-2 text-sm capitalize text-slate-500"
            />
          </div>

          <button
            type="submit"
            disabled={saving}
            className="inline-flex items-center gap-2 rounded-xl bg-blue-600 px-4 py-2.5 text-sm font-semibold text-white transition hover:bg-blue-700 disabled:opacity-60"
          >
            <Save className="h-4 w-4" />
            {saving ? "Saving..." : "Save Profile"}
          </button>
        </form>

        <div className="space-y-4 rounded-xl border border-slate-200 bg-white p-6 shadow-card">
          <div className="flex items-center justify-between">
            <h2 className="text-base font-bold text-slate-900">
              System Connectivity Diagnostics
            </h2>
            <button
              type="button"
              onClick={fetchHealth}
              disabled={checkingHealth}
              className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700 transition hover:bg-slate-50"
            >
              <RefreshCw className={`h-3.5 w-3.5 ${checkingHealth ? "animate-spin" : ""}`} />
              Refresh
            </button>
          </div>

          <div className="space-y-3 text-xs">
            <div className="flex items-center justify-between rounded-xl border border-slate-200 bg-slate-50 p-3.5">
              <div className="flex items-center gap-3">
                <Database className="h-4 w-4 text-blue-600" />
                <div>
                  <p className="font-semibold text-slate-900">MySQL Database</p>
                  <p className="text-slate-500">
                    {health?.services?.mysql
                      ? `${health.services.mysql.host}:${health.services.mysql.port}/${health.services.mysql.database}`
                      : "Backend API unreachable"}
                  </p>
                </div>
              </div>
              <span
                className={`rounded-md border px-2.5 py-0.5 font-semibold ${
                  health?.services?.mysql?.connected
                    ? "border-emerald-200 bg-emerald-50 text-emerald-700"
                    : "border-rose-200 bg-rose-50 text-rose-700"
                }`}
              >
                {health?.services?.mysql?.connected ? "Connected" : "Disconnected"}
              </span>
            </div>

            <div className="flex items-center justify-between rounded-xl border border-slate-200 bg-slate-50 p-3.5">
              <div className="flex items-center gap-3">
                <Sparkles className="h-4 w-4 text-amber-500" />
                <div>
                  <p className="font-semibold text-slate-900">Google Gemini AI</p>
                  <p className="text-slate-500">
                    Model: {health?.services?.gemini_ai?.model || "Unknown"}
                  </p>
                </div>
              </div>
              <span
                className={`rounded-md border px-2.5 py-0.5 font-semibold ${
                  health?.services?.gemini_ai?.configured
                    ? "border-emerald-200 bg-emerald-50 text-emerald-700"
                    : "border-amber-200 bg-amber-50 text-amber-700"
                }`}
              >
                {health?.services?.gemini_ai?.configured ? "API Key Set" : "Key Missing"}
              </span>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
