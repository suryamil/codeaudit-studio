import { COLORS } from "../theme/theme";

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
      text: COLORS.emerald,
      bg: COLORS.emeraldSoft,
      border: COLORS.emeraldBorder,
      stroke: COLORS.emerald,
      label: "Healthy",
    };
  }
  if (score >= 65) {
    return {
      text: COLORS.amber,
      bg: COLORS.amberSoft,
      border: COLORS.amberBorder,
      stroke: COLORS.amber,
      label: "Needs Review",
    };
  }
  return {
    text: COLORS.rose,
    bg: COLORS.roseSoft,
    border: COLORS.roseBorder,
    stroke: COLORS.rose,
    label: "At Risk",
  };
}

export function getSeverityStyle(severity) {
  const key = String(severity || "info").toLowerCase();
  const styles = {
    critical: {
      text: COLORS.rose,
      bg: COLORS.roseSoft,
      border: COLORS.roseBorder,
      dot: COLORS.rose,
      label: "Critical",
    },
    high: {
      text: COLORS.orange,
      bg: COLORS.orangeSoft,
      border: COLORS.orangeBorder,
      dot: COLORS.orange,
      label: "High",
    },
    medium: {
      text: COLORS.amber,
      bg: COLORS.amberSoft,
      border: COLORS.amberBorder,
      dot: COLORS.amber,
      label: "Medium",
    },
    low: {
      text: COLORS.primary,
      bg: COLORS.primarySoft,
      border: COLORS.primaryBorder,
      dot: COLORS.primary,
      label: "Low",
    },
    info: {
      text: COLORS.textSecondary,
      bg: COLORS.surfaceAlt,
      border: COLORS.border,
      dot: COLORS.textMuted,
      label: "Info",
    },
  };
  return styles[key] || styles.info;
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
  if (error.message === "Network Error" || error.code === "ERR_NETWORK") {
    return "Cannot reach the FastAPI backend. Check your Wi-Fi connection and Backend Server URL in Settings.";
  }
  return error.message || fallback;
}
