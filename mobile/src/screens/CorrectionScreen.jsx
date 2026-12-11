import { Ionicons } from "@expo/vector-icons";
import * as Clipboard from "expo-clipboard";
import React, { useCallback, useEffect, useMemo, useState } from "react";
import {
  ActivityIndicator,
  ScrollView,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from "react-native";

import AlertBanner from "../components/AlertBanner";
import Badge from "../components/Badge";
import { analysisService } from "../services/analysisService";
import { COLORS, MONO_FONT, SHADOW_CARD } from "../theme/theme";
import { computeLineDiff } from "../utils/diff";
import { extractApiError } from "../utils/formatters";

export default function CorrectionScreen({ route }) {
  const { analysisId } = route.params || {};
  const [analysis, setAnalysis] = useState(null);
  const [viewMode, setViewMode] = useState("diff");
  const [loading, setLoading] = useState(true);
  const [generating, setGenerating] = useState(false);
  const [applying, setApplying] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");

  const loadCorrection = useCallback(async () => {
    if (!analysisId) return;
    setLoading(true);
    setError("");
    try {
      let data = await analysisService.getAnalysisById(analysisId);
      if (!data.corrected_code) {
        setGenerating(true);
        await analysisService.generateCorrection({ analysisId: data.id });
        data = await analysisService.getAnalysisById(analysisId);
      }
      setAnalysis(data);
    } catch (err) {
      setError(extractApiError(err, "Failed to load automated correction."));
    } finally {
      setLoading(false);
      setGenerating(false);
    }
  }, [analysisId]);

  useEffect(() => {
    loadCorrection();
  }, [loadCorrection]);

  const diffLines = useMemo(
    () =>
      computeLineDiff(
        analysis?.original_code || "",
        analysis?.corrected_code || ""
      ),
    [analysis?.original_code, analysis?.corrected_code]
  );

  const handleCopy = async () => {
    if (!analysis?.corrected_code) return;
    await Clipboard.setStringAsync(analysis.corrected_code);
    setNotice("Corrected source code copied to clipboard.");
  };

  const handleShareFile = async () => {
    if (!analysis?.corrected_code) return;
    setError("");
    try {
      await analysisService.exportSourceFile(
        analysis.filename,
        analysis.corrected_code
      );
      setNotice(`Prepared fixed_${analysis.filename}.`);
    } catch (err) {
      setError(extractApiError(err, "Failed to share corrected file."));
    }
  };

  const handleRegenerate = async () => {
    if (!analysis || generating) return;
    setGenerating(true);
    setError("");
    setNotice("");
    try {
      await analysisService.generateCorrection({ analysisId: analysis.id });
      const refreshed = await analysisService.getAnalysisById(analysis.id);
      setAnalysis(refreshed);
      setNotice("Regenerated automated fix and verification check.");
    } catch (err) {
      setError(extractApiError(err, "Failed to regenerate correction."));
    } finally {
      setGenerating(false);
    }
  };

  const handleApply = async () => {
    if (!analysis || applying) return;
    setApplying(true);
    setError("");
    setNotice("");
    try {
      const updated = await analysisService.applyCorrection(analysis.id);
      setAnalysis(updated);
      setNotice(
        updated.status === "corrected"
          ? "Verified fixes marked resolved. Original code preserved."
          : "Partially applied fixes; remaining warnings need manual review."
      );
    } catch (err) {
      setError(extractApiError(err, "Unable to apply automated correction."));
    } finally {
      setApplying(false);
    }
  };

  if (loading) {
    return (
      <View style={styles.centerBox}>
        <ActivityIndicator size="large" color={COLORS.primary} />
        <Text style={styles.loadingText}>
          {generating
            ? "Generating AI correction & verifying syntax..."
            : "Loading diff viewer..."}
        </Text>
      </View>
    );
  }

  if (!analysis) {
    return (
      <View style={styles.centerBox}>
        <AlertBanner
          tone="error"
          message={error || "Correction data unavailable."}
          style={{ marginHorizontal: 16 }}
        />
      </View>
    );
  }

  const verification = analysis.correction_verification || {};
  const unresolvedList = verification.unresolved_issues || [];
  const remainingFindings = verification.remaining_findings || [];

  return (
    <ScrollView style={styles.screen} contentContainerStyle={styles.container}>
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

      <View style={styles.headerCard}>
        <View style={styles.metaRow}>
          <Badge label={analysis.filename} />
          <Badge label={String(analysis.language).toUpperCase()} />
          <Badge
            label={analysis.status.replace("_", " ").toUpperCase()}
            textColor={
              analysis.status === "corrected" ? COLORS.emerald : COLORS.amber
            }
            bgColor={
              analysis.status === "corrected"
                ? COLORS.emeraldSoft
                : COLORS.amberSoft
            }
            borderColor={
              analysis.status === "corrected"
                ? COLORS.emeraldBorder
                : COLORS.amberBorder
            }
          />
        </View>
        <Text style={styles.title}>{analysis.title}</Text>
        <Text style={styles.noteText}>
          Original submission is preserved safely. Static & security checks run
          automatically on generated code.
        </Text>
      </View>

      {verification && Object.keys(verification).length > 0 ? (
        <AlertBanner
          tone={
            verification.syntax_valid === false
              ? "error"
              : unresolvedList.length || remainingFindings.length
              ? "warning"
              : "success"
          }
          title={
            verification.syntax_valid === false
              ? "Post-Correction Syntax Failed"
              : unresolvedList.length || remainingFindings.length
              ? "Partial Fix Verification"
              : "Post-Correction Verification Passed"
          }
          message={
            verification.syntax_valid === false
              ? "Generated code did not pass syntax validation."
              : unresolvedList.length || remainingFindings.length
              ? `${
                  unresolvedList.length + remainingFindings.length
                } item(s) still require manual review.`
              : "Static and security re-checks reported zero remaining critical patterns."
          }
          style={styles.mb12}
        />
      ) : null}

      <View style={styles.actionsGrid}>
        <TouchableOpacity style={styles.toolBtn} onPress={handleCopy}>
          <Ionicons name="copy-outline" size={16} color={COLORS.text} />
          <Text style={styles.toolBtnText}>Copy Fix</Text>
        </TouchableOpacity>
        <TouchableOpacity style={styles.toolBtn} onPress={handleShareFile}>
          <Ionicons name="share-outline" size={16} color={COLORS.text} />
          <Text style={styles.toolBtnText}>Export File</Text>
        </TouchableOpacity>
        <TouchableOpacity
          style={styles.toolBtn}
          onPress={handleRegenerate}
          disabled={generating}
        >
          {generating ? (
            <ActivityIndicator size="small" color={COLORS.primary} />
          ) : (
            <Ionicons name="refresh-outline" size={16} color={COLORS.primary} />
          )}
          <Text style={[styles.toolBtnText, { color: COLORS.primary }]}>
            Regenerate
          </Text>
        </TouchableOpacity>
      </View>

      <View style={styles.tabs}>
        {[
          { id: "diff", label: "Unified Diff" },
          { id: "corrected", label: "Corrected" },
          { id: "original", label: "Original" },
        ].map((tab) => {
          const active = viewMode === tab.id;
          return (
            <TouchableOpacity
              key={tab.id}
              style={[styles.tab, active && styles.tabActive]}
              onPress={() => setViewMode(tab.id)}
            >
              <Text style={[styles.tabText, active && styles.tabTextActive]}>
                {tab.label}
              </Text>
            </TouchableOpacity>
          );
        })}
      </View>

      <View style={styles.codeCard}>
        <ScrollView horizontal showsHorizontalScrollIndicator>
          <View style={{ minWidth: "100%" }}>
            {viewMode === "diff"
              ? diffLines.map((line, index) => {
                  const bg =
                    line.type === "added"
                      ? "#064E3B"
                      : line.type === "removed"
                      ? "#4C0519"
                      : "transparent";
                  const prefix =
                    line.type === "added"
                      ? "+"
                      : line.type === "removed"
                      ? "-"
                      : " ";
                  const textColor =
                    line.type === "added"
                      ? "#A7F3D0"
                      : line.type === "removed"
                      ? "#FECDD3"
                      : COLORS.codeText;
                  return (
                    <View
                      key={index}
                      style={[styles.diffRow, { backgroundColor: bg }]}
                    >
                      <Text style={styles.lineNum}>
                        {line.oldLine ?? " "}
                      </Text>
                      <Text style={styles.lineNum}>
                        {line.newLine ?? " "}
                      </Text>
                      <Text style={[styles.diffPrefix, { color: textColor }]}>
                        {prefix}
                      </Text>
                      <Text style={[styles.codeLine, { color: textColor }]}>
                        {line.text || " "}
                      </Text>
                    </View>
                  );
                })
              : (
                  (viewMode === "corrected"
                    ? analysis.corrected_code
                    : analysis.original_code) || ""
                )
                  .split(/\r?\n/)
                  .map((line, idx) => (
                    <View key={idx} style={styles.diffRow}>
                      <Text style={styles.lineNum}>{idx + 1}</Text>
                      <Text style={styles.codeLine}>{line || " "}</Text>
                    </View>
                  ))}
          </View>
        </ScrollView>
      </View>

      <TouchableOpacity
        style={[
          styles.applyBtn,
          (applying || analysis.status === "corrected") && styles.applyBtnMuted,
        ]}
        onPress={handleApply}
        disabled={applying}
      >
        {applying ? (
          <ActivityIndicator color={COLORS.white} />
        ) : (
          <>
            <Ionicons
              name="checkmark-circle-outline"
              size={18}
              color={COLORS.white}
            />
            <Text style={styles.applyBtnText}>
              {analysis.status === "corrected"
                ? "Correction Marked Applied"
                : "Apply Correction & Resolve Findings"}
            </Text>
          </>
        )}
      </TouchableOpacity>

      {analysis.correction_notes?.length ? (
        <View style={styles.notesCard}>
          <Text style={styles.sectionTitle}>Explanation of Modifications</Text>
          <View style={{ gap: 10 }}>
            {analysis.correction_notes.map((note, idx) => (
              <View key={idx} style={styles.noteItem}>
                <View style={styles.noteHeader}>
                  <Text style={styles.noteTitle}>{note.title}</Text>
                  {note.line_range ? (
                    <Badge label={`Lines ${note.line_range}`} />
                  ) : null}
                </View>
                <Text style={styles.noteBody}>{note.explanation}</Text>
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
  headerCard: {
    backgroundColor: COLORS.surface,
    borderRadius: 14,
    borderWidth: 1,
    borderColor: COLORS.border,
    padding: 14,
    marginBottom: 12,
    ...SHADOW_CARD,
  },
  metaRow: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: 6,
    marginBottom: 8,
  },
  title: {
    fontSize: 17,
    fontWeight: "800",
    color: COLORS.text,
  },
  noteText: {
    fontSize: 12,
    color: COLORS.textMuted,
    marginTop: 4,
    lineHeight: 17,
  },
  actionsGrid: {
    flexDirection: "row",
    gap: 8,
    marginBottom: 12,
  },
  toolBtn: {
    flex: 1,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 5,
    backgroundColor: COLORS.surface,
    borderWidth: 1,
    borderColor: COLORS.border,
    borderRadius: 10,
    paddingVertical: 10,
  },
  toolBtnText: {
    fontSize: 12,
    fontWeight: "700",
    color: COLORS.text,
  },
  tabs: {
    flexDirection: "row",
    backgroundColor: COLORS.surfaceAlt,
    borderRadius: 12,
    padding: 4,
    marginBottom: 10,
  },
  tab: {
    flex: 1,
    paddingVertical: 8,
    borderRadius: 9,
    alignItems: "center",
  },
  tabActive: {
    backgroundColor: COLORS.surface,
    ...SHADOW_CARD,
  },
  tabText: {
    fontSize: 12,
    fontWeight: "600",
    color: COLORS.textMuted,
  },
  tabTextActive: {
    color: COLORS.text,
    fontWeight: "700",
  },
  codeCard: {
    backgroundColor: COLORS.codeBg,
    borderRadius: 14,
    paddingVertical: 10,
    marginBottom: 14,
    overflow: "hidden",
  },
  diffRow: {
    flexDirection: "row",
    alignItems: "flex-start",
    paddingHorizontal: 10,
    paddingVertical: 2,
  },
  lineNum: {
    width: 26,
    minWidth: 26,
    flexShrink: 0,
    fontFamily: MONO_FONT,
    fontSize: 11,
    color: COLORS.codeMuted,
    textAlign: "right",
    marginRight: 6,
  },
  diffPrefix: {
    width: 14,
    fontFamily: MONO_FONT,
    fontSize: 12,
    fontWeight: "700",
  },
  codeLine: {
    fontFamily: MONO_FONT,
    fontSize: 12,
    color: COLORS.codeText,
    lineHeight: 18,
  },
  applyBtn: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 8,
    backgroundColor: COLORS.emerald,
    borderRadius: 12,
    paddingVertical: 13,
    marginBottom: 14,
  },
  applyBtnMuted: {
    opacity: 0.85,
  },
  applyBtnText: {
    color: COLORS.white,
    fontSize: 14,
    fontWeight: "700",
  },
  notesCard: {
    backgroundColor: COLORS.surface,
    borderRadius: 14,
    borderWidth: 1,
    borderColor: COLORS.border,
    padding: 14,
    ...SHADOW_CARD,
  },
  sectionTitle: {
    fontSize: 15,
    fontWeight: "700",
    color: COLORS.text,
    marginBottom: 10,
  },
  noteItem: {
    backgroundColor: COLORS.background,
    borderRadius: 10,
    borderWidth: 1,
    borderColor: COLORS.border,
    padding: 12,
  },
  noteHeader: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    gap: 8,
    marginBottom: 4,
  },
  noteTitle: {
    flex: 1,
    fontSize: 13,
    fontWeight: "700",
    color: COLORS.text,
  },
  noteBody: {
    fontSize: 12,
    color: COLORS.textSecondary,
    lineHeight: 18,
  },
});
