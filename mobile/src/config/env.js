import Constants from "expo-constants";
import { Platform } from "react-native";

function normalizeHostUrl(rawUrl) {
  const trimmed = String(rawUrl || "").trim().replace(/\/+$/, "");
  if (!trimmed) return "";
  if (trimmed.startsWith("http://") || trimmed.startsWith("https://")) {
    return trimmed;
  }
  return `http://${trimmed}`;
}

export function getDefaultApiBaseUrl() {
  const envUrl = process.env.EXPO_PUBLIC_API_BASE_URL;
  if (envUrl) {
    return normalizeHostUrl(envUrl);
  }

  if (Platform.OS === "web") {
    return "http://127.0.0.1:8000";
  }

  // When running via Expo Go on a physical device, infer the dev machine LAN IP
  // from Expo's hostUri (e.g. "192.168.1.25:8081" -> "http://192.168.1.25:8000").
  const hostUri =
    Constants.expoConfig?.hostUri ||
    Constants.manifest2?.extra?.expoGo?.debuggerHost ||
    "";
  const hostIp = hostUri.split(":")[0];
  if (hostIp && hostIp !== "127.0.0.1" && hostIp !== "localhost") {
    return `http://${hostIp}:8000`;
  }

  if (Platform.OS === "android") {
    return "http://10.0.2.2:8000";
  }

  return "http://127.0.0.1:8000";
}

export { normalizeHostUrl };
