import { Ionicons } from "@expo/vector-icons";
import React, { useEffect, useState } from "react";
import {
  ActivityIndicator,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from "react-native";

import AlertBanner from "../components/AlertBanner";
import Badge from "../components/Badge";
import { getDefaultApiBaseUrl } from "../config/env";
import { useAuth } from "../context/AuthContext";
import { analysisService } from "../services/analysisService";
import { authService } from "../services/authService";
import { COLORS, SHADOW_CARD } from "../theme/theme";
import { extractApiError, formatDateTime } from "../utils/formatters";

export default function ProfileSettingsScreen() {
  const { user, logout, refreshProfile, apiBaseUrl, updateServerUrl } =
    useAuth();
  const [fullName, setFullName] = useState(user?.full_name || "");
  const [serverInput, setServerInput] = useState(apiBaseUrl);
  const [savingProfile, setSavingProfile] = useState(false);
  const [checkingHealth, setCheckingHealth] = useState(false);
  const [health, setHealth] = useState(null);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");

  useEffect(() => {
    setFullName(user?.full_name || "");
  }, [user?.full_name]);

  useEffect(() => {
    setServerInput(apiBaseUrl);
  }, [apiBaseUrl]);

  const handleSaveProfile = async () => {
    setError("");
    setNotice("");
    const cleaned = fullName.trim();
    if (cleaned.length < 2) {
      setError("Full name must be at least 2 characters.");
      return;
    }

    setSavingProfile(true);
    try {
      await authService.updateProfile({ fullName: cleaned });
      await refreshProfile();
      setNotice("Profile updated.");
    } catch (err) {
      setError(extractApiError(err, "Failed to update profile."));
    } finally {
      setSavingProfile(false);
    }
  };

  const handleTestBackend = async (customUrl) => {
    setCheckingHealth(true);
    setError("");
    setNotice("");
    try {
      const updated = await updateServerUrl(customUrl ?? serverInput);
      setServerInput(updated);
      const data = await analysisService.getSystemHealth();
      setHealth(data);
      setNotice(`Connected to ${data.app} (${updated}).`);
    } catch (err) {
      setHealth(null);
      setError(extractApiError(err, "Cannot connect to backend API."));
    } finally {
      setCheckingHealth(false);
    }
  };

  const initials = (user?.full_name || "Developer")
    .split(" ")
    .filter(Boolean)
    .slice(0, 2)
    .map((part) => part[0].toUpperCase())
    .join("");

  return (
    <ScrollView
      style={styles.screen}
      contentContainerStyle={styles.container}
      keyboardShouldPersistTaps="handled"
    >
      <Text style={styles.pageTitle}>Profile & Settings</Text>
      <Text style={styles.pageSub}>
        Account management and FastAPI backend connection
      </Text>

      {error ? (
        <AlertBanner
          tone="error"
          message={error}
          onDismiss={() => setError("")}
          style={styles.mb12}
        />
      ) : null}

      {notice ? (
        <AlertBanner
          tone="success"
          message={notice}
          onDismiss={() => setNotice("")}
          style={styles.mb12}
        />
      ) : null}

      <View style={styles.card}>
        <View style={styles.profileHeader}>
          <View style={styles.avatar}>
            <Text style={styles.avatarText}>{initials || "CA"}</Text>
          </View>
          <View style={{ flex: 1 }}>
            <Text style={styles.userName}>{user?.full_name}</Text>
            <Text style={styles.userEmail}>{user?.email}</Text>
            <View style={styles.badgeRow}>
              <Badge label={String(user?.role || "developer").toUpperCase()} />
              <Badge
                label={user?.is_active ? "ACTIVE" : "INACTIVE"}
                textColor={COLORS.emerald}
                bgColor={COLORS.emeraldSoft}
                borderColor={COLORS.emeraldBorder}
              />
            </View>
          </View>
        </View>

        <Text style={styles.metaDate}>
          Member since {formatDateTime(user?.created_at)}
        </Text>

        <Text style={styles.label}>Full Name</Text>
        <TextInput
          style={styles.input}
          value={fullName}
          onChangeText={setFullName}
          placeholder="Your full name"
          placeholderTextColor={COLORS.textMuted}
        />

        <TouchableOpacity
          style={styles.primaryBtn}
          onPress={handleSaveProfile}
          disabled={savingProfile}
        >
          {savingProfile ? (
            <ActivityIndicator color={COLORS.white} />
          ) : (
            <Text style={styles.primaryBtnText}>Save Profile</Text>
          )}
        </TouchableOpacity>
      </View>

      <View style={styles.card}>
        <Text style={styles.sectionTitle}>Backend Server Connection</Text>
        <Text style={styles.sectionSub}>
          FastAPI API base URL used for code audits, MySQL storage, and Gemini
          corrections.
        </Text>

        <TextInput
          style={styles.input}
          value={serverInput}
          onChangeText={setServerInput}
          placeholder="http://192.168.1.x:8000"
          placeholderTextColor={COLORS.textMuted}
          autoCapitalize="none"
          autoCorrect={false}
        />

        <View style={styles.btnRow}>
          <TouchableOpacity
            style={styles.secondaryBtn}
            onPress={() => handleTestBackend(getDefaultApiBaseUrl())}
          >
            <Text style={styles.secondaryBtnText}>Auto-Detect</Text>
          </TouchableOpacity>
          <TouchableOpacity
            style={[styles.primaryBtn, { flex: 1 }]}
            onPress={() => handleTestBackend()}
            disabled={checkingHealth}
          >
            {checkingHealth ? (
              <ActivityIndicator color={COLORS.white} />
            ) : (
              <Text style={styles.primaryBtnText}>Save & Test Health</Text>
            )}
          </TouchableOpacity>
        </View>

        {health ? (
          <View style={styles.healthBox}>
            <Text style={styles.healthItem}>
              Status: {health.status} ({health.environment})
            </Text>
            <Text style={styles.healthItem}>
              MySQL:{" "}
              {health.services?.mysql?.connected
                ? `Connected (${health.services?.mysql?.database})`
                : "Unavailable"}
            </Text>
            <Text style={styles.healthItem}>
              Gemini AI:{" "}
              {health.services?.gemini_ai?.configured
                ? `Configured (${health.services?.gemini_ai?.model})`
                : "Not configured"}
            </Text>
          </View>
        ) : null}
      </View>

      <TouchableOpacity style={styles.logoutBtn} onPress={logout}>
        <Ionicons name="log-out-outline" size={18} color={COLORS.rose} />
        <Text style={styles.logoutText}>Sign Out</Text>
      </TouchableOpacity>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  screen: {
    flex: 1,
    backgroundColor: COLORS.background,
  },
  container: {
    padding: 16,
    paddingBottom: 32,
  },
  pageTitle: {
    fontSize: 20,
    fontWeight: "800",
    color: COLORS.text,
  },
  pageSub: {
    fontSize: 13,
    color: COLORS.textMuted,
    marginTop: 2,
    marginBottom: 14,
  },
  mb12: {
    marginBottom: 12,
  },
  card: {
    backgroundColor: COLORS.surface,
    borderRadius: 14,
    borderWidth: 1,
    borderColor: COLORS.border,
    padding: 16,
    marginBottom: 14,
    ...SHADOW_CARD,
  },
  profileHeader: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
    marginBottom: 10,
  },
  avatar: {
    width: 52,
    height: 52,
    borderRadius: 16,
    backgroundColor: COLORS.navy,
    alignItems: "center",
    justifyContent: "center",
  },
  avatarText: {
    fontSize: 18,
    fontWeight: "800",
    color: COLORS.white,
  },
  userName: {
    fontSize: 16,
    fontWeight: "700",
    color: COLORS.text,
  },
  userEmail: {
    fontSize: 13,
    color: COLORS.textSecondary,
    marginTop: 1,
    marginBottom: 6,
  },
  badgeRow: {
    flexDirection: "row",
    gap: 6,
  },
  metaDate: {
    fontSize: 12,
    color: COLORS.textMuted,
    marginBottom: 14,
  },
  label: {
    fontSize: 12,
    fontWeight: "700",
    color: COLORS.textSecondary,
    marginBottom: 6,
    textTransform: "uppercase",
    letterSpacing: 0.4,
  },
  input: {
    backgroundColor: COLORS.background,
    borderWidth: 1,
    borderColor: COLORS.border,
    borderRadius: 10,
    paddingHorizontal: 12,
    paddingVertical: 10,
    fontSize: 14,
    color: COLORS.text,
    marginBottom: 12,
  },
  sectionTitle: {
    fontSize: 15,
    fontWeight: "700",
    color: COLORS.text,
    marginBottom: 4,
  },
  sectionSub: {
    fontSize: 12,
    color: COLORS.textMuted,
    lineHeight: 17,
    marginBottom: 12,
  },
  btnRow: {
    flexDirection: "row",
    gap: 8,
  },
  primaryBtn: {
    backgroundColor: COLORS.primary,
    borderRadius: 10,
    paddingVertical: 11,
    paddingHorizontal: 14,
    alignItems: "center",
    justifyContent: "center",
  },
  primaryBtnText: {
    color: COLORS.white,
    fontSize: 13,
    fontWeight: "700",
  },
  secondaryBtn: {
    backgroundColor: COLORS.surfaceAlt,
    borderWidth: 1,
    borderColor: COLORS.border,
    borderRadius: 10,
    paddingVertical: 11,
    paddingHorizontal: 14,
    alignItems: "center",
    justifyContent: "center",
  },
  secondaryBtnText: {
    fontSize: 13,
    fontWeight: "600",
    color: COLORS.textSecondary,
  },
  healthBox: {
    marginTop: 12,
    backgroundColor: COLORS.emeraldSoft,
    borderWidth: 1,
    borderColor: COLORS.emeraldBorder,
    borderRadius: 10,
    padding: 12,
    gap: 3,
  },
  healthItem: {
    fontSize: 12,
    color: COLORS.emerald,
    fontWeight: "600",
  },
  logoutBtn: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 8,
    backgroundColor: COLORS.roseSoft,
    borderWidth: 1,
    borderColor: COLORS.roseBorder,
    borderRadius: 12,
    paddingVertical: 13,
  },
  logoutText: {
    color: COLORS.rose,
    fontSize: 14,
    fontWeight: "700",
  },
});
