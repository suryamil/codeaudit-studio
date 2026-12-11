import { Platform } from "react-native";

export const COLORS = {
  navy: "#0F172A",
  navyMuted: "#1E293B",
  primary: "#2563EB",
  primaryDark: "#1D4ED8",
  primarySoft: "#EFF6FF",
  primaryBorder: "#BFDBFE",
  background: "#F8FAFC",
  surface: "#FFFFFF",
  surfaceAlt: "#F1F5F9",
  border: "#E2E8F0",
  text: "#0F172A",
  textSecondary: "#475569",
  textMuted: "#64748B",
  emerald: "#059669",
  emeraldSoft: "#ECFDF5",
  emeraldBorder: "#A7F3D0",
  amber: "#D97706",
  amberSoft: "#FFFBEB",
  amberBorder: "#FDE68A",
  orange: "#EA580C",
  orangeSoft: "#FFF7ED",
  orangeBorder: "#FED7AA",
  rose: "#E11D48",
  roseSoft: "#FFF1F2",
  roseBorder: "#FECDD3",
  codeBg: "#0B1120",
  codeText: "#E2E8F0",
  codeMuted: "#64748B",
  white: "#FFFFFF",
};

export const MONO_FONT = Platform.select({
  ios: "Menlo",
  android: "monospace",
  default: "monospace",
});

export const SHADOW_CARD = Platform.select({
  ios: {
    shadowColor: "#0F172A",
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.05,
    shadowRadius: 8,
  },
  android: {
    elevation: 2,
  },
  default: {
    shadowColor: "#0F172A",
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.05,
    shadowRadius: 8,
  },
});
