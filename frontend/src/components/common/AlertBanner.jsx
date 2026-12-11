import { AlertCircle, CheckCircle2, Info, TriangleAlert, X } from "lucide-react";

const VARIANT_MAP = {
  error: {
    container: "bg-rose-50 border-rose-200 text-rose-900",
    icon: AlertCircle,
    iconColor: "text-rose-600",
  },
  warning: {
    container: "bg-amber-50 border-amber-200 text-amber-900",
    icon: TriangleAlert,
    iconColor: "text-amber-600",
  },
  success: {
    container: "bg-emerald-50 border-emerald-200 text-emerald-900",
    icon: CheckCircle2,
    iconColor: "text-emerald-600",
  },
  info: {
    container: "bg-blue-50 border-blue-200 text-blue-900",
    icon: Info,
    iconColor: "text-blue-600",
  },
};

export function AlertBanner({ variant = "info", title, message, onDismiss, className = "" }) {
  if (!message) return null;
  const style = VARIANT_MAP[variant] || VARIANT_MAP.info;
  const Icon = style.icon;

  return (
    <div
      role="alert"
      className={`flex items-start gap-3 rounded-xl border px-4 py-3 text-sm shadow-sm ${style.container} ${className}`}
    >
      <Icon className={`mt-0.5 h-4 w-4 shrink-0 ${style.iconColor}`} />
      <div className="min-w-0 flex-1">
        {title && <p className="font-semibold leading-5">{title}</p>}
        <p className="text-xs leading-relaxed opacity-90 sm:text-sm">{message}</p>
      </div>
      {onDismiss && (
        <button
          type="button"
          onClick={onDismiss}
          className="rounded-md p-1 opacity-60 transition hover:bg-black/5 hover:opacity-100"
          aria-label="Dismiss notification"
        >
          <X className="h-4 w-4" />
        </button>
      )}
    </div>
  );
}
