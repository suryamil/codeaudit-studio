export function formatDateTime(isoString) {
  if (!isoString) return "—";
  const date = new Date(isoString);
  if (Number.isNaN(date.getTime())) return "—";
  return date.toLocaleString(undefined, {
    month: "short",
    day: "numeric",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  });
}

export function getScoreTone(score) {
  if (score >= 85) {
    return {
      text: "text-emerald-700",
      bg: "bg-emerald-50",
      border: "border-emerald-200",
      bar: "bg-emerald-600",
      stroke: "#059669",
      label: "Healthy",
    };
  }
  if (score >= 65) {
    return {
      text: "text-amber-700",
      bg: "bg-amber-50",
      border: "border-amber-200",
      bar: "bg-amber-500",
      stroke: "#d97706",
      label: "Needs Review",
    };
  }
  return {
    text: "text-rose-700",
    bg: "bg-rose-50",
    border: "border-rose-200",
    bar: "bg-rose-600",
    stroke: "#e11d48",
    label: "At Risk",
  };
}

export function getSeverityStyle(severity) {
  const styles = {
    critical: {
      badge: "bg-rose-50 text-rose-700 border-rose-200",
      dot: "bg-rose-600",
      label: "Critical",
    },
    high: {
      badge: "bg-orange-50 text-orange-700 border-orange-200",
      dot: "bg-orange-500",
      label: "High",
    },
    medium: {
      badge: "bg-amber-50 text-amber-700 border-amber-200",
      dot: "bg-amber-500",
      label: "Medium",
    },
    low: {
      badge: "bg-blue-50 text-blue-700 border-blue-200",
      dot: "bg-blue-600",
      label: "Low",
    },
    info: {
      badge: "bg-slate-100 text-slate-700 border-slate-200",
      dot: "bg-slate-500",
      label: "Info",
    },
  };
  return styles[severity] || styles.info;
}

export function extractApiError(error, fallback = "An unexpected error occurred.") {
  if (!error) return fallback;
  const responseData = error.response?.data;
  if (responseData?.error?.message) {
    return responseData.error.message;
  }
  if (typeof responseData?.detail === "string") {
    return responseData.detail;
  }
  if (Array.isArray(responseData?.detail) && responseData.detail.length > 0) {
    return responseData.detail.map((item) => item.msg).join(", ");
  }
  if (error.message === "Network Error") {
    return "Cannot reach the backend API server. Verify FastAPI is running on the configured port.";
  }
  return error.message || fallback;
}
