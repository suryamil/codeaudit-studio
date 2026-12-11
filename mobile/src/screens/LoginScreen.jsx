import { Ionicons } from "@expo/vector-icons";
import React, { useState } from "react";
import {
  ActivityIndicator,
  KeyboardAvoidingView,
  Platform,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";

import AlertBanner from "../components/AlertBanner";
import { useAuth } from "../context/AuthContext";
import { analysisService } from "../services/analysisService";
import { COLORS, SHADOW_CARD } from "../theme/theme";
import { extractApiError } from "../utils/formatters";

export default function LoginScreen({ navigation }) {
  const { login, apiBaseUrl, updateServerUrl } = useAuth();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  const [showServerConfig, setShowServerConfig] = useState(false);
  const [serverInput, setServerInput] = useState(apiBaseUrl);
  const [serverStatus, setServerStatus] = useState(null);
  const [testingServer, setTestingServer] = useState(false);

  const handleLogin = async () => {
    setError("");
    const cleanedEmail = email.trim();
    if (!cleanedEmail || !cleanedEmail.includes("@")) {
      setError("Enter a valid email address.");
      return;
    }
    if (!password) {
      setError("Password is required.");
      return;
    }

    setLoading(true);
    try {
      await login({ email: cleanedEmail, password });
    } catch (err) {
      setError(extractApiError(err, "Invalid email or password."));
    } finally {
      setLoading(false);
    }
  };

  const handleSaveAndTestServer = async () => {
    setTestingServer(true);
    setServerStatus(null);
    try {
      const updated = await updateServerUrl(serverInput);
      setServerInput(updated);
      const health = await analysisService.getSystemHealth();
      setServerStatus({
        tone: "success",
        message: `Connected (${health.app || "API"} • MySQL ${
          health.services?.mysql?.connected ? "ready" : "unavailable"
        })`,
      });
    } catch (err) {
      setServerStatus({
        tone: "error",
        message: extractApiError(err, "Could not connect to server URL."),
      });
    } finally {
      setTestingServer(false);
    }
  };

  return (
    <SafeAreaView style={styles.safeArea}>
      <KeyboardAvoidingView
        style={{ flex: 1 }}
        behavior={Platform.OS === "ios" ? "padding" : undefined}
      >
        <ScrollView
          contentContainerStyle={styles.container}
          keyboardShouldPersistTaps="handled"
        >
          <View style={styles.header}>
            <View style={styles.logoCircle}>
              <Ionicons name="code-slash" size={22} color={COLORS.white} />
            </View>
            <Text style={styles.title}>Sign in to CodeAudit</Text>
            <Text style={styles.subtitle}>
              Access your cloud audits, AI fixes, and reports
            </Text>
          </View>

          <View style={styles.card}>
            {error ? (
              <AlertBanner
                tone="error"
                message={error}
                onDismiss={() => setError("")}
                style={styles.mb14}
              />
            ) : null}

            <Text style={styles.label}>Email Address</Text>
            <TextInput
              style={styles.input}
              placeholder="developer@company.com"
              placeholderTextColor={COLORS.textMuted}
              autoCapitalize="none"
              autoComplete="email"
              keyboardType="email-address"
              value={email}
              onChangeText={setEmail}
            />

            <Text style={styles.label}>Password</Text>
            <View style={styles.passwordWrap}>
              <TextInput
                style={styles.passwordInput}
                placeholder="Enter your password"
                placeholderTextColor={COLORS.textMuted}
                secureTextEntry={!showPassword}
                autoCapitalize="none"
                value={password}
                onChangeText={setPassword}
              />
              <TouchableOpacity
                style={styles.eyeBtn}
                onPress={() => setShowPassword((prev) => !prev)}
              >
                <Ionicons
                  name={showPassword ? "eye-off-outline" : "eye-outline"}
                  size={20}
                  color={COLORS.textMuted}
                />
              </TouchableOpacity>
            </View>

            <TouchableOpacity
              style={[styles.primaryBtn, loading && styles.disabledBtn]}
              onPress={handleLogin}
              disabled={loading}
            >
              {loading ? (
                <ActivityIndicator color={COLORS.white} />
              ) : (
                <Text style={styles.primaryBtnText}>Sign In</Text>
              )}
            </TouchableOpacity>

            <View style={styles.switchRow}>
              <Text style={styles.switchLabel}>Need an account?</Text>
              <TouchableOpacity onPress={() => navigation.navigate("Register")}>
                <Text style={styles.switchLink}>Create Account</Text>
              </TouchableOpacity>
            </View>
          </View>

          <TouchableOpacity
            style={styles.serverToggle}
            onPress={() => setShowServerConfig((prev) => !prev)}
          >
            <Ionicons
              name="server-outline"
              size={16}
              color={COLORS.textSecondary}
            />
            <Text style={styles.serverToggleText}>
              Backend API: {apiBaseUrl}
            </Text>
            <Ionicons
              name={showServerConfig ? "chevron-up" : "chevron-down"}
              size={16}
              color={COLORS.textMuted}
            />
          </TouchableOpacity>

          {showServerConfig ? (
            <View style={styles.serverCard}>
              <Text style={styles.label}>Backend Server URL</Text>
              <TextInput
                style={styles.input}
                placeholder="http://192.168.1.x:8000"
                placeholderTextColor={COLORS.textMuted}
                autoCapitalize="none"
                autoCorrect={false}
                value={serverInput}
                onChangeText={setServerInput}
              />
              <Text style={styles.serverHint}>
                Tip: On a physical phone using Expo Go, use your computer LAN
                IP (port 8000) on the same Wi-Fi.
              </Text>
              {serverStatus ? (
                <AlertBanner
                  tone={serverStatus.tone}
                  message={serverStatus.message}
                  style={styles.mb10}
                />
              ) : null}
              <TouchableOpacity
                style={styles.secondaryBtn}
                onPress={handleSaveAndTestServer}
                disabled={testingServer}
              >
                {testingServer ? (
                  <ActivityIndicator size="small" color={COLORS.primary} />
                ) : (
                  <Text style={styles.secondaryBtnText}>
                    Save & Test Connection
                  </Text>
                )}
              </TouchableOpacity>
            </View>
          ) : null}
        </ScrollView>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safeArea: {
    flex: 1,
    backgroundColor: COLORS.background,
  },
  container: {
    padding: 20,
    paddingBottom: 32,
  },
  header: {
    alignItems: "center",
    marginTop: 8,
    marginBottom: 22,
  },
  logoCircle: {
    width: 48,
    height: 48,
    borderRadius: 14,
    backgroundColor: COLORS.navy,
    alignItems: "center",
    justifyContent: "center",
    marginBottom: 12,
  },
  title: {
    fontSize: 22,
    fontWeight: "800",
    color: COLORS.text,
  },
  subtitle: {
    fontSize: 13,
    color: COLORS.textMuted,
    marginTop: 4,
    textAlign: "center",
  },
  card: {
    backgroundColor: COLORS.surface,
    borderRadius: 16,
    borderWidth: 1,
    borderColor: COLORS.border,
    padding: 18,
    ...SHADOW_CARD,
  },
  mb14: {
    marginBottom: 14,
  },
  mb10: {
    marginBottom: 10,
  },
  label: {
    fontSize: 13,
    fontWeight: "600",
    color: COLORS.text,
    marginBottom: 6,
  },
  input: {
    backgroundColor: COLORS.background,
    borderWidth: 1,
    borderColor: COLORS.border,
    borderRadius: 10,
    paddingHorizontal: 12,
    paddingVertical: 11,
    fontSize: 15,
    color: COLORS.text,
    marginBottom: 14,
  },
  passwordWrap: {
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: COLORS.background,
    borderWidth: 1,
    borderColor: COLORS.border,
    borderRadius: 10,
    marginBottom: 18,
  },
  passwordInput: {
    flex: 1,
    paddingHorizontal: 12,
    paddingVertical: 11,
    fontSize: 15,
    color: COLORS.text,
  },
  eyeBtn: {
    paddingHorizontal: 12,
    paddingVertical: 10,
  },
  primaryBtn: {
    backgroundColor: COLORS.primary,
    borderRadius: 12,
    paddingVertical: 13,
    alignItems: "center",
    justifyContent: "center",
  },
  disabledBtn: {
    opacity: 0.7,
  },
  primaryBtnText: {
    color: COLORS.white,
    fontSize: 15,
    fontWeight: "700",
  },
  switchRow: {
    flexDirection: "row",
    justifyContent: "center",
    alignItems: "center",
    gap: 6,
    marginTop: 16,
  },
  switchLabel: {
    fontSize: 13,
    color: COLORS.textSecondary,
  },
  switchLink: {
    fontSize: 13,
    fontWeight: "700",
    color: COLORS.primary,
  },
  serverToggle: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 6,
    marginTop: 18,
    paddingVertical: 8,
  },
  serverToggleText: {
    fontSize: 12,
    color: COLORS.textSecondary,
    fontWeight: "500",
  },
  serverCard: {
    backgroundColor: COLORS.surface,
    borderRadius: 14,
    borderWidth: 1,
    borderColor: COLORS.border,
    padding: 14,
    marginTop: 6,
  },
  serverHint: {
    fontSize: 12,
    color: COLORS.textMuted,
    lineHeight: 17,
    marginTop: -6,
    marginBottom: 12,
  },
  secondaryBtn: {
    borderRadius: 10,
    borderWidth: 1,
    borderColor: COLORS.primaryBorder,
    backgroundColor: COLORS.primarySoft,
    paddingVertical: 10,
    alignItems: "center",
  },
  secondaryBtnText: {
    fontSize: 13,
    fontWeight: "700",
    color: COLORS.primary,
  },
});
