import { Ionicons } from "@expo/vector-icons";
import React from "react";
import {
  ScrollView,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";

import { COLORS, SHADOW_CARD } from "../theme/theme";

const FEATURES = [
  {
    icon: "shield-checkmark-outline",
    title: "Static & Security Audit",
    desc: "Detects SQL injection, unsafe eval, unused imports, complexity spikes, and syntax faults safely.",
    color: COLORS.primary,
    bg: COLORS.primarySoft,
  },
  {
    icon: "sparkles-outline",
    title: "Google Gemini AI Insights",
    desc: "Contextual bug explanations, CWE mappings, and severity scoring computed via your FastAPI backend.",
    color: COLORS.emerald,
    bg: COLORS.emeraldSoft,
  },
  {
    icon: "git-compare-outline",
    title: "Automated Code Correction",
    desc: "Inspect line-by-line diffs, post-fix verification checks, copy fixes, or export PDF reports on the go.",
    color: COLORS.amber,
    bg: COLORS.amberSoft,
  },
];

export default function WelcomeScreen({ navigation }) {
  return (
    <SafeAreaView style={styles.safeArea}>
      <ScrollView
        contentContainerStyle={styles.container}
        showsVerticalScrollIndicator={false}
      >
        <View style={styles.heroCard}>
          <View style={styles.brandRow}>
            <View style={styles.logoBadge}>
              <Ionicons name="code-slash" size={20} color={COLORS.white} />
            </View>
            <View>
              <Text style={styles.brandName}>CodeAudit Studio</Text>
              <Text style={styles.brandSub}>Mobile Security & Quality</Text>
            </View>
          </View>

          <Text style={styles.heroTitle}>
            Intelligent Source Code Quality Assessment & Bug Detection
          </Text>
          <Text style={styles.heroText}>
            Audit source files, track quality metrics, inspect AI-powered fixes,
            and download PDF reports across iOS, Android, and Web.
          </Text>

          <View style={styles.ctaGroup}>
            <TouchableOpacity
              style={styles.primaryBtn}
              onPress={() => navigation.navigate("Register")}
            >
              <Text style={styles.primaryBtnText}>Get Started</Text>
              <Ionicons name="arrow-forward" size={18} color={COLORS.white} />
            </TouchableOpacity>

            <TouchableOpacity
              style={styles.secondaryBtn}
              onPress={() => navigation.navigate("Login")}
            >
              <Text style={styles.secondaryBtnText}>Sign In</Text>
            </TouchableOpacity>
          </View>
        </View>

        <Text style={styles.sectionTitle}>Core Capabilities</Text>
        <View style={styles.featureList}>
          {FEATURES.map((item) => (
            <View key={item.title} style={styles.featureCard}>
              <View style={[styles.featureIcon, { backgroundColor: item.bg }]}>
                <Ionicons name={item.icon} size={20} color={item.color} />
              </View>
              <View style={styles.featureBody}>
                <Text style={styles.featureTitle}>{item.title}</Text>
                <Text style={styles.featureDesc}>{item.desc}</Text>
              </View>
            </View>
          ))}
        </View>
      </ScrollView>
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
  heroCard: {
    backgroundColor: COLORS.navy,
    borderRadius: 20,
    padding: 22,
    marginBottom: 24,
    ...SHADOW_CARD,
  },
  brandRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
    marginBottom: 18,
  },
  logoBadge: {
    width: 40,
    height: 40,
    borderRadius: 12,
    backgroundColor: COLORS.primary,
    alignItems: "center",
    justifyContent: "center",
  },
  brandName: {
    fontSize: 17,
    fontWeight: "800",
    color: COLORS.white,
  },
  brandSub: {
    fontSize: 12,
    color: "#94A3B8",
  },
  heroTitle: {
    fontSize: 24,
    fontWeight: "800",
    color: COLORS.white,
    lineHeight: 31,
    marginBottom: 10,
  },
  heroText: {
    fontSize: 14,
    color: "#CBD5E1",
    lineHeight: 21,
    marginBottom: 20,
  },
  ctaGroup: {
    flexDirection: "row",
    gap: 10,
  },
  primaryBtn: {
    flex: 1,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 8,
    backgroundColor: COLORS.primary,
    paddingVertical: 13,
    borderRadius: 12,
  },
  primaryBtnText: {
    color: COLORS.white,
    fontSize: 15,
    fontWeight: "700",
  },
  secondaryBtn: {
    paddingHorizontal: 20,
    paddingVertical: 13,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: "#334155",
    backgroundColor: COLORS.navyMuted,
    alignItems: "center",
    justifyContent: "center",
  },
  secondaryBtnText: {
    color: COLORS.white,
    fontSize: 15,
    fontWeight: "600",
  },
  sectionTitle: {
    fontSize: 16,
    fontWeight: "700",
    color: COLORS.text,
    marginBottom: 12,
  },
  featureList: {
    gap: 12,
  },
  featureCard: {
    flexDirection: "row",
    alignItems: "flex-start",
    gap: 12,
    backgroundColor: COLORS.surface,
    borderRadius: 14,
    borderWidth: 1,
    borderColor: COLORS.border,
    padding: 14,
    ...SHADOW_CARD,
  },
  featureIcon: {
    width: 40,
    height: 40,
    borderRadius: 10,
    alignItems: "center",
    justifyContent: "center",
  },
  featureBody: {
    flex: 1,
  },
  featureTitle: {
    fontSize: 14,
    fontWeight: "700",
    color: COLORS.text,
    marginBottom: 3,
  },
  featureDesc: {
    fontSize: 13,
    color: COLORS.textSecondary,
    lineHeight: 18,
  },
});
