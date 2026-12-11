import { Ionicons } from "@expo/vector-icons";
import { useFocusEffect } from "@react-navigation/native";
import React, { useCallback, useMemo, useState } from "react";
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
import IssueCard from "../components/IssueCard";
import ScoreRing from "../components/ScoreRing";
import { analysisService } from "../services/analysisService";
import { COLORS, SHADOW_CARD } from "../theme/theme";
import {
  extractApiError,
  formatDateTime,
  getScoreTone,
} from "../utils/formatters";

export default function ResultsScreen({ route, navigation }) {
  const { analysisId, initialAnalysis = null } = route.params || {};
  const [analysis, setAnalysis] = useState(initialAnalysis);
  const [loading, setLoading] = useState(!initialAnalysis);
  const [refreshing, setRefreshing] = useState(false);
  const [downloadingPdf, setDownloadingPdf] = useState(false);
  const [issueFilter, setIssueFilter] = useState("all");
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");

  const fetchDetail = useCallback(
    async (isRefresh = false) => {
      if (!analysisId) return;
      if (isRefresh) setRefreshing(true);
      setError("");
      try {
        const data = await analysisService.getAnalysisById(analysisId);
        setAnalysis(data);
      } catch (err) {
        setError(extractApiError(err, "Failed to load analysis results."));
      } finally {
        setLoading(false);
        setRefreshing(false);
      }
    },
    [analysisId]
  );

  useFocusEffect(
    useCallback(() => {
      fetchDetail(false);
    }, [fetchDetail])
  );

  const handleToggleIssue = async (issueId, nextResolved) => {
    setError("");
    try {
      const updated = await analysisService.toggleIssueResolution(
        analysis.id,
        issueId,
        nextResolved
      );
      setAnalysis((prev) => ({
        ...prev,
        issues: (prev.issues || []).map((item) =>
          item.id === issueId ? updated : item
        ),
      }));
    } catch (err) {
      setError(extractApiError(err, "Unable to update issue status."));
    }
  };

  const handleDownloadPdf = async () => {
    if (!analysis || downloadingPdf) return;
    setDownloadingPdf(true);
    setError("");
    setNotice("");
    try {
      await analysisService.downloadReportPdf(analysis.id);
      setNotice("PDF report prepared cleanly.");
    } catch (err) {
      setError(extractApiError(err, "Failed to generate PDF report."));
    } finally {
      setDownloadingPdf(false);
    }
  };

  const filteredIssues = useMemo(() => {
    const all = analysis?.issues || [];
    if (issueFilter === "security") {
      return all.filter((item) => item.category === "security");
    }
    if (issueFilter === "bugs") {
      return all.filter((item) => item.category !== "security");
    }
    return all;
  }, [analysis, issueFilter]);

  if (loading && !analysis) {
    return (
      <View style={styles.centerBox}>
        <ActivityIndicator size="large" color={COLORS.primary} />
        <Text style={styles.loadingText}>Loading analysis report...</Text>
      </View>
    );
  }

  if (!analysis) {
    return (
      <View style={styles.centerBox}>
        <AlertBanner
          tone="error"
          message={error || "Analysis report not found."}
          style={{ marginHorizontal: 16 }}
        />
      </View>
    );
  }

  const complexity = analysis.complexity_analysis || {};
  const metricRows = [
    { label: "Maintainability", value: analysis.maintainability_score },
    { label: "Security", value: analysis.security_score },
    { label: "Performance", value: analysis.performance_score },
    { label: "Readability", value: analysis.readability_score },
    { label: "Reliability", value: analysis.reliability_score },
  ];

  return (
    <ScrollView
      style={styles.screen}
      contentContainerStyle={styles.container}
      refreshControl={
        <RefreshControl
          refreshing={refreshing}
          onRefresh={() => fetchDetail(true)}
          tintColor={COLORS.primary}
        />
      }
    >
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

      <View style={styles.actionBar}>
        <TouchableOpacity
          style={styles.pdfBtn}
          onPress={handleDownloadPdf}
          disabled={downloadingPdf}
        >
          {downloadingPdf ? (
            <ActivityIndicator size="small" color={COLORS.text} />
          ) : (
            <Ionicons name="document-text-outline" size={16} color={COLORS.text} />
          )}
          <Text style={styles.pdfBtnText}>PDF Report</Text>
        </TouchableOpacity>

        <TouchableOpacity
          style={styles.fixBtn}
          onPress={() =>
            navigation.navigate("Correction", { analysisId: analysis.id })
          }
        >
          <Ionicons name="sparkles-outline" size={16} color={COLORS.white} />
          <Text style={styles.fixBtnText}>
            {analysis.corrected_code
              ? "View Automated Correction"
              : "Generate Fix"}
          </Text>
        </TouchableOpacity>
      </View>

      <View style={styles.card}>
        <View style={styles.metaRow}>
          <Badge label={analysis.filename} />
          <Badge label={String(analysis.language).toUpperCase()} />
          <Badge
            label={analysis.model_used || "gemini"}
            textColor={COLORS.primary}
            bgColor={COLORS.primarySoft}
            borderColor={COLORS.primaryBorder}
          />
        </View>

        <Text style={styles.auditTitle}>{analysis.title}</Text>
        <Text style={styles.auditDate}>
          Audited {formatDateTime(analysis.created_at)}
        </Text>

        {analysis.summary ? (
          <View style={styles.summaryBox}>
            <Ionicons
              name="bulb-outline"
              size={16}
              color={COLORS.primary}
              style={{ marginTop: 2 }}
            />
            <Text style={styles.summaryText}>{analysis.summary}</Text>
          </View>
        ) : null}

        <View style={styles.ringsRow}>
          <ScoreRing score={analysis.quality_score} label="Overall Quality" />
          <ScoreRing score={analysis.security_score} label="Security" />
          <ScoreRing score={analysis.reliability_score} label="Reliability" />
        </View>
      </View>

      <View style={styles.card}>
        <Text style={styles.sectionTitle}>Code Quality Metrics</Text>
        <View style={styles.metricsList}>
          {metricRows.map((metric) => {
            const tone = getScoreTone(metric.value);
            return (
              <View key={metric.label} style={styles.metricRow}>
                <View style={styles.metricLabelRow}>
                  <Text style={styles.metricLabel}>{metric.label}</Text>
                  <Text style={[styles.metricScore, { color: tone.text }]}>
                    {Math.round(metric.value)} / 100
                  </Text>
                </View>
                <View style={styles.track}>
                  <View
                    style={[
                      styles.fill,
                      {
                        width: `${Math.max(0, Math.min(100, metric.value))}%`,
                        backgroundColor: tone.stroke,
                      },
                    ]}
                  />
                </View>
              </View>
            );
          })}
        </View>
      </View>

      <View style={styles.card}>
        <Text style={styles.sectionTitle}>Complexity & Static Metrics</Text>
        <View style={styles.grid}>
          <View style={styles.gridItem}>
            <Text style={styles.gridLabel}>Lines of Code</Text>
            <Text style={styles.gridValue}>{analysis.lines_of_code}</Text>
          </View>
          <View style={styles.gridItem}>
            <Text style={styles.gridLabel}>Complexity</Text>
            <Text style={styles.gridValue}>
              {analysis.cyclomatic_complexity}
            </Text>
          </View>
          <View style={styles.gridItem}>
            <Text style={styles.gridLabel}>Max Nesting</Text>
            <Text style={styles.gridValue}>
              {complexity.max_nesting_depth ?? "—"}
            </Text>
          </View>
          <View style={styles.gridItem}>
            <Text style={styles.gridLabel}>Functions</Text>
            <Text style={styles.gridValue}>
              {complexity.function_count ?? "—"}
            </Text>
          </View>
          <View style={styles.gridItem}>
            <Text style={styles.gridLabel}>Comment Ratio</Text>
            <Text style={styles.gridValue}>
              {complexity.comment_ratio_pct != null
                ? `${complexity.comment_ratio_pct}%`
                : "—"}
            </Text>
          </View>
          <View style={styles.gridItem}>
            <Text style={styles.gridLabel}>Syntax Check</Text>
            <Text
              style={[
                styles.gridValue,
                {
                  color:
                    complexity.syntax_valid === false
                      ? COLORS.rose
                      : COLORS.emerald,
                },
              ]}
            >
              {complexity.syntax_valid === false ? "Invalid" : "Valid"}
            </Text>
          </View>
        </View>
      </View>

      <View style={styles.findingsHeader}>
        <Text style={styles.sectionTitle}>
          Detected Findings ({analysis.issues?.length || 0})
        </Text>
        <View style={styles.filterPills}>
          {[
            { id: "all", label: "All" },
            { id: "security", label: "Security" },
            { id: "bugs", label: "Bugs & Quality" },
          ].map((tab) => {
            const active = issueFilter === tab.id;
            return (
              <TouchableOpacity
                key={tab.id}
                style={[styles.pill, active && styles.pillActive]}
                onPress={() => setIssueFilter(tab.id)}
              >
                <Text style={[styles.pillText, active && styles.pillTextActive]}>
                  {tab.label}
                </Text>
              </TouchableOpacity>
            );
          })}
        </View>
      </View>

      {filteredIssues.length === 0 ? (
        <View style={styles.card}>
          <Text style={styles.emptyFindings}>
            No issues matched this filter.
          </Text>
        </View>
      ) : (
        filteredIssues.map((issue) => (
          <IssueCard
            key={issue.id}
            issue={issue}
            onToggleResolved={handleToggleIssue}
          />
        ))
      )}

      {analysis.recommendations?.length ? (
        <View style={[styles.card, { marginTop: 6 }]}>
          <Text style={styles.sectionTitle}>AI Recommendations</Text>
          <View style={styles.recsList}>
            {analysis.recommendations.map((rec, idx) => (
              <View key={idx} style={styles.recRow}>
                <View style={styles.recBullet}>
                  <Text style={styles.recNum}>{idx + 1}</Text>
                </View>
                <Text style={styles.recText}>{rec}</Text>
              </View>
            ))}
          </View>
        </View>
      ) : null}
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
  mb12: {
    marginBottom: 12,
  },
  actionBar: {
    flexDirection: "row",
    gap: 10,
    marginBottom: 14,
  },
  pdfBtn: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 6,
    backgroundColor: COLORS.surface,
    borderWidth: 1,
    borderColor: COLORS.border,
    borderRadius: 12,
    paddingHorizontal: 14,
    paddingVertical: 11,
  },
  pdfBtnText: {
    fontSize: 13,
    fontWeight: "700",
    color: COLORS.text,
  },
  fixBtn: {
    flex: 1,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 6,
    backgroundColor: COLORS.primary,
    borderRadius: 12,
    paddingVertical: 11,
  },
  fixBtnText: {
    fontSize: 13,
    fontWeight: "700",
    color: COLORS.white,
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
  metaRow: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: 6,
    marginBottom: 10,
  },
  auditTitle: {
    fontSize: 18,
    fontWeight: "800",
    color: COLORS.text,
  },
  auditDate: {
    fontSize: 12,
    color: COLORS.textMuted,
    marginTop: 3,
    marginBottom: 12,
  },
  summaryBox: {
    flexDirection: "row",
    alignItems: "flex-start",
    gap: 8,
    backgroundColor: COLORS.primarySoft,
    borderWidth: 1,
    borderColor: COLORS.primaryBorder,
    borderRadius: 10,
    padding: 12,
    marginBottom: 16,
  },
  summaryText: {
    flex: 1,
    fontSize: 13,
    color: COLORS.text,
    lineHeight: 19,
  },
  ringsRow: {
    flexDirection: "row",
    justifyContent: "space-around",
    alignItems: "center",
    paddingTop: 4,
  },
  sectionTitle: {
    fontSize: 15,
    fontWeight: "700",
    color: COLORS.text,
    marginBottom: 10,
  },
  metricsList: {
    gap: 10,
  },
  metricRow: {
    gap: 4,
  },
  metricLabelRow: {
    flexDirection: "row",
    justifyContent: "space-between",
  },
  metricLabel: {
    fontSize: 13,
    fontWeight: "600",
    color: COLORS.textSecondary,
  },
  metricScore: {
    fontSize: 13,
    fontWeight: "700",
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
  grid: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: 10,
  },
  gridItem: {
    width: "47%",
    backgroundColor: COLORS.background,
    borderRadius: 10,
    borderWidth: 1,
    borderColor: COLORS.border,
    padding: 10,
  },
  gridLabel: {
    fontSize: 11,
    color: COLORS.textMuted,
    fontWeight: "600",
  },
  gridValue: {
    fontSize: 17,
    fontWeight: "800",
    color: COLORS.text,
    marginTop: 2,
  },
  findingsHeader: {
    marginBottom: 10,
  },
  filterPills: {
    flexDirection: "row",
    gap: 8,
  },
  pill: {
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 999,
    borderWidth: 1,
    borderColor: COLORS.border,
    backgroundColor: COLORS.surface,
  },
  pillActive: {
    backgroundColor: COLORS.navy,
    borderColor: COLORS.navy,
  },
  pillText: {
    fontSize: 12,
    fontWeight: "600",
    color: COLORS.textSecondary,
  },
  pillTextActive: {
    color: COLORS.white,
  },
  emptyFindings: {
    fontSize: 13,
    color: COLORS.textMuted,
    textAlign: "center",
    paddingVertical: 8,
  },
  recsList: {
    gap: 10,
  },
  recRow: {
    flexDirection: "row",
    alignItems: "flex-start",
    gap: 10,
  },
  recBullet: {
    width: 22,
    height: 22,
    borderRadius: 11,
    backgroundColor: COLORS.primarySoft,
    alignItems: "center",
    justifyContent: "center",
  },
  recNum: {
    fontSize: 11,
    fontWeight: "700",
    color: COLORS.primary,
  },
  recText: {
    flex: 1,
    fontSize: 13,
    color: COLORS.textSecondary,
    lineHeight: 19,
  },
});
