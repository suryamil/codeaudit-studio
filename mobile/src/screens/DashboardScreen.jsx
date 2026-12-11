import { Ionicons } from "@expo/vector-icons";
import { useFocusEffect } from "@react-navigation/native";
import React, { useCallback, useState } from "react";
import {
  ActivityIndicator,
  RefreshControl,
  ScrollView,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from "react-native";

import AlertBanner from "../components/AlertBanner";
import Badge from "../components/Badge";
import EmptyState from "../components/EmptyState";
import MetricCard from "../components/MetricCard";
import TrendChartCard from "../components/TrendChartCard";
import { useAuth } from "../context/AuthContext";
import { analysisService } from "../services/analysisService";
import { COLORS, SHADOW_CARD } from "../theme/theme";
import {
  extractApiError,
  formatDateTime,
  getScoreTone,
  getSeverityStyle,
} from "../utils/formatters";

export default function DashboardScreen({ navigation }) {
  const { user } = useAuth();
  const [overview, setOverview] = useState(null);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState("");

  const fetchOverview = useCallback(async (isRefresh = false) => {
    if (isRefresh) setRefreshing(true);
    else setLoading((prev) => prev && !overview);
    setError("");
    try {
      const data = await analysisService.getOverview();
      setOverview(data);
    } catch (err) {
      setError(extractApiError(err, "Unable to load dashboard metrics."));
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, []);

  useFocusEffect(
    useCallback(() => {
      fetchOverview(false);
    }, [fetchOverview])
  );

  if (loading && !overview) {
    return (
      <View style={styles.centerBox}>
        <ActivityIndicator size="large" color={COLORS.primary} />
        <Text style={styles.loadingText}>Loading quality metrics...</Text>
      </View>
    );
  }

  const totalSeverityCount = (overview?.severity_breakdown || []).reduce(
    (sum, item) => sum + (item.count || 0),
    0
  );

  return (
    <ScrollView
      style={styles.screen}
      contentContainerStyle={styles.container}
      refreshControl={
        <RefreshControl
          refreshing={refreshing}
          onRefresh={() => fetchOverview(true)}
          tintColor={COLORS.primary}
        />
      }
    >
      <View style={styles.heroHeader}>
        <View style={{ flex: 1 }}>
          <Text style={styles.greeting}>
            Welcome back, {user?.full_name?.split(" ")[0] || "Developer"}
          </Text>
          <Text style={styles.subGreeting}>
            Code quality & security telemetry
          </Text>
        </View>
        <TouchableOpacity
          style={styles.newAuditBtn}
          onPress={() => navigation.navigate("Analyze")}
        >
          <Ionicons name="add" size={18} color={COLORS.white} />
          <Text style={styles.newAuditText}>New Audit</Text>
        </TouchableOpacity>
      </View>

      {error ? (
        <AlertBanner
          tone="error"
          message={error}
          onDismiss={() => setError("")}
          style={{ marginBottom: 14 }}
        />
      ) : null}

      <View style={styles.kpiRow}>
        <MetricCard
          label="Total Analyses"
          value={overview?.total_analyses ?? 0}
          subtitle="Completed code audits"
          icon="layers-outline"
          accentColor={COLORS.primary}
          accentBg={COLORS.primarySoft}
        />
        <MetricCard
          label="Avg Quality"
          value={`${overview?.average_quality_score ?? 0}%`}
          subtitle={`Security ${overview?.average_security_score ?? 0}%`}
          icon="shield-checkmark-outline"
          accentColor={COLORS.emerald}
          accentBg={COLORS.emeraldSoft}
        />
      </View>

      <View style={styles.kpiRow}>
        <MetricCard
          label="Bugs Detected"
          value={overview?.total_issues_detected ?? 0}
          subtitle={`${overview?.critical_and_high_count ?? 0} critical/high`}
          icon="bug-outline"
          accentColor={COLORS.rose}
          accentBg={COLORS.roseSoft}
        />
        <MetricCard
          label="Resolved"
          value={overview?.resolved_issues_count ?? 0}
          subtitle={`Avg CC ${overview?.average_complexity ?? 0}`}
          icon="checkmark-done-outline"
          accentColor={COLORS.amber}
          accentBg={COLORS.amberSoft}
        />
      </View>

      {overview?.quality_trend?.length ? (
        <View style={styles.section}>
          <TrendChartCard qualityTrend={overview.quality_trend} />
        </View>
      ) : null}

      {overview?.severity_breakdown?.length ? (
        <View style={[styles.card, styles.section]}>
          <Text style={styles.sectionTitle}>Severity Distribution</Text>
          <Text style={styles.sectionSub}>
            Issues categorized across all your audited files
          </Text>
          <View style={styles.barsWrap}>
            {overview.severity_breakdown.map((item) => {
              const sev = getSeverityStyle(item.key);
              const pct =
                totalSeverityCount > 0
                  ? Math.round((item.count / totalSeverityCount) * 100)
                  : 0;
              return (
                <View key={item.key} style={styles.barRow}>
                  <View style={styles.barLabelRow}>
                    <Text style={styles.barLabel}>{item.name}</Text>
                    <Text style={styles.barCount}>
                      {item.count} ({pct}%)
                    </Text>
                  </View>
                  <View style={styles.track}>
                    <View
                      style={[
                        styles.fill,
                        { width: `${pct}%`, backgroundColor: sev.dot },
                      ]}
                    />
                  </View>
                </View>
              );
            })}
          </View>
        </View>
      ) : null}

      <View style={styles.section}>
        <View style={styles.sectionHeaderRow}>
          <Text style={styles.sectionTitle}>Recent Analyses</Text>
          {overview?.recent_analyses?.length ? (
            <TouchableOpacity onPress={() => navigation.navigate("History")}>
              <Text style={styles.seeAll}>See All</Text>
            </TouchableOpacity>
          ) : null}
        </View>

        {!overview?.recent_analyses?.length ? (
          <EmptyState
            icon="code-working-outline"
            title="No Code Audits Yet"
            description="Run your first AI-powered source code analysis to populate quality scores and trends."
            actionLabel="Analyse Code Now"
            onAction={() => navigation.navigate("Analyze")}
          />
        ) : (
          overview.recent_analyses.map((item) => {
            const tone = getScoreTone(item.quality_score);
            return (
              <TouchableOpacity
                key={item.id}
                style={styles.recentCard}
                onPress={() =>
                  navigation.navigate("Results", { analysisId: item.id })
                }
              >
                <View style={{ flex: 1 }}>
                  <Text style={styles.recentTitle} numberOfLines={1}>
                    {item.title}
                  </Text>
                  <Text style={styles.recentMeta} numberOfLines={1}>
                    {item.filename} • {item.language.toUpperCase()} •{" "}
                    {item.bug_count} issues
                  </Text>
                  <Text style={styles.recentDate}>
                    {formatDateTime(item.created_at)}
                  </Text>
                </View>
                <View style={styles.scoreCol}>
                  <Badge
                    label={`${Math.round(item.quality_score)}/100`}
                    textColor={tone.text}
                    bgColor={tone.bg}
                    borderColor={tone.border}
                  />
                  <Ionicons
                    name="chevron-forward"
                    size={16}
                    color={COLORS.textMuted}
                  />
                </View>
              </TouchableOpacity>
            );
          })
        )}
      </View>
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
    paddingBottom: 28,
  },
  centerBox: {
    flex: 1,
    backgroundColor: COLORS.background,
    alignItems: "center",
    justifyContent: "center",
    gap: 10,
  },
  loadingText: {
    fontSize: 13,
    color: COLORS.textMuted,
  },
  heroHeader: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    gap: 12,
    marginBottom: 16,
  },
  greeting: {
    fontSize: 20,
    fontWeight: "800",
    color: COLORS.text,
  },
  subGreeting: {
    fontSize: 13,
    color: COLORS.textMuted,
    marginTop: 2,
  },
  newAuditBtn: {
    flexDirection: "row",
    alignItems: "center",
    gap: 4,
    backgroundColor: COLORS.primary,
    paddingHorizontal: 14,
    paddingVertical: 10,
    borderRadius: 10,
  },
  newAuditText: {
    color: COLORS.white,
    fontSize: 13,
    fontWeight: "700",
  },
  kpiRow: {
    flexDirection: "row",
    gap: 10,
    marginBottom: 10,
  },
  section: {
    marginTop: 8,
    marginBottom: 8,
  },
  card: {
    backgroundColor: COLORS.surface,
    borderRadius: 14,
    borderWidth: 1,
    borderColor: COLORS.border,
    padding: 14,
    ...SHADOW_CARD,
  },
  sectionHeaderRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    marginBottom: 10,
  },
  sectionTitle: {
    fontSize: 15,
    fontWeight: "700",
    color: COLORS.text,
  },
  sectionSub: {
    fontSize: 12,
    color: COLORS.textMuted,
    marginTop: 2,
    marginBottom: 12,
  },
  seeAll: {
    fontSize: 13,
    fontWeight: "600",
    color: COLORS.primary,
  },
  barsWrap: {
    gap: 10,
  },
  barRow: {
    gap: 5,
  },
  barLabelRow: {
    flexDirection: "row",
    justifyContent: "space-between",
  },
  barLabel: {
    fontSize: 12,
    fontWeight: "600",
    color: COLORS.textSecondary,
  },
  barCount: {
    fontSize: 12,
    color: COLORS.textMuted,
    fontWeight: "600",
  },
  track: {
    height: 8,
    backgroundColor: COLORS.surfaceAlt,
    borderRadius: 999,
    overflow: "hidden",
  },
  fill: {
    height: "100%",
    borderRadius: 999,
  },
  recentCard: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    gap: 12,
    backgroundColor: COLORS.surface,
    borderRadius: 14,
    borderWidth: 1,
    borderColor: COLORS.border,
    padding: 14,
    marginBottom: 8,
    ...SHADOW_CARD,
  },
  recentTitle: {
    fontSize: 14,
    fontWeight: "700",
    color: COLORS.text,
    marginBottom: 3,
  },
  recentMeta: {
    fontSize: 12,
    color: COLORS.textSecondary,
    marginBottom: 2,
  },
  recentDate: {
    fontSize: 11,
    color: COLORS.textMuted,
  },
  scoreCol: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
  },
});
