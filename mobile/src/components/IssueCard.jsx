import { Ionicons } from "@expo/vector-icons";
import React, { useState } from "react";
import {
  ActivityIndicator,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from "react-native";

import { COLORS, MONO_FONT, SHADOW_CARD } from "../theme/theme";
import { getSeverityStyle } from "../utils/formatters";
import Badge from "./Badge";

export default function IssueCard({ issue, onToggleResolved }) {
  const [expanded, setExpanded] = useState(false);
  const [updating, setUpdating] = useState(false);

  const sev = getSeverityStyle(issue.severity);
  const lineRange =
    issue.line_start === issue.line_end
      ? `Line ${issue.line_start}`
      : `Lines ${issue.line_start}–${issue.line_end}`;

  const handleToggle = async () => {
    if (!onToggleResolved || updating) return;
    setUpdating(true);
    try {
      await onToggleResolved(issue.id, !issue.is_resolved);
    } finally {
      setUpdating(false);
    }
  };

  return (
    <View style={[styles.card, issue.is_resolved && styles.cardResolved]}>
      <TouchableOpacity
        activeOpacity={0.8}
        onPress={() => setExpanded((prev) => !prev)}
      >
        <View style={styles.badgeRow}>
          <Badge
            label={sev.label}
            textColor={sev.text}
            bgColor={sev.bg}
            borderColor={sev.border}
          />
          <Badge
            label={String(issue.category || "bug")
              .replace("_", " ")
              .toUpperCase()}
          />
          <Badge label={lineRange} />
          {issue.cwe_id ? <Badge label={issue.cwe_id} /> : null}
          {issue.is_resolved ? (
            <Badge
              label="Resolved"
              textColor={COLORS.emerald}
              bgColor={COLORS.emeraldSoft}
              borderColor={COLORS.emeraldBorder}
            />
          ) : null}
        </View>

        <View style={styles.titleRow}>
          <Text style={styles.title}>{issue.title}</Text>
          <Ionicons
            name={expanded ? "chevron-up" : "chevron-down"}
            size={18}
            color={COLORS.textMuted}
          />
        </View>

        <Text style={styles.description} numberOfLines={expanded ? undefined : 3}>
          {issue.description}
        </Text>
      </TouchableOpacity>

      {expanded ? (
        <View style={styles.details}>
          {issue.impact ? (
            <View style={styles.detailBlock}>
              <Text style={styles.detailHeading}>Impact</Text>
              <Text style={styles.detailText}>{issue.impact}</Text>
            </View>
          ) : null}

          {issue.suggestion ? (
            <View style={styles.detailBlock}>
              <Text style={styles.detailHeading}>Recommendation</Text>
              <Text style={styles.detailText}>{issue.suggestion}</Text>
            </View>
          ) : null}

          {issue.code_snippet ? (
            <View style={styles.detailBlock}>
              <Text style={styles.detailHeading}>Problematic Snippet</Text>
              <View style={styles.codeBox}>
                <Text style={styles.codeText}>{issue.code_snippet}</Text>
              </View>
            </View>
          ) : null}

          {issue.fixed_snippet ? (
            <View style={styles.detailBlock}>
              <Text style={styles.detailHeading}>Suggested Fix</Text>
              <View style={[styles.codeBox, styles.fixedCodeBox]}>
                <Text style={[styles.codeText, { color: "#A7F3D0" }]}>
                  {issue.fixed_snippet}
                </Text>
              </View>
            </View>
          ) : null}
        </View>
      ) : null}

      <View style={styles.footer}>
        <TouchableOpacity
          onPress={() => setExpanded((prev) => !prev)}
          style={styles.expandBtn}
        >
          <Text style={styles.expandText}>
            {expanded ? "Hide Details" : "Inspect Details"}
          </Text>
        </TouchableOpacity>

        {onToggleResolved ? (
          <TouchableOpacity
            onPress={handleToggle}
            disabled={updating}
            style={[
              styles.resolveBtn,
              issue.is_resolved && styles.resolveBtnDone,
            ]}
          >
            {updating ? (
              <ActivityIndicator size="small" color={COLORS.primary} />
            ) : (
              <>
                <Ionicons
                  name={
                    issue.is_resolved
                      ? "checkmark-circle"
                      : "checkmark-circle-outline"
                  }
                  size={15}
                  color={issue.is_resolved ? COLORS.emerald : COLORS.primary}
                />
                <Text
                  style={[
                    styles.resolveText,
                    issue.is_resolved && { color: COLORS.emerald },
                  ]}
                >
                  {issue.is_resolved ? "Resolved" : "Mark Resolved"}
                </Text>
              </>
            )}
          </TouchableOpacity>
        ) : null}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  card: {
    backgroundColor: COLORS.surface,
    borderRadius: 14,
    borderWidth: 1,
    borderColor: COLORS.border,
    padding: 14,
    marginBottom: 10,
    ...SHADOW_CARD,
  },
  cardResolved: {
    opacity: 0.78,
    backgroundColor: "#FAFDFB",
  },
  badgeRow: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: 6,
    marginBottom: 8,
  },
  titleRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    gap: 8,
    marginBottom: 4,
  },
  title: {
    flex: 1,
    fontSize: 15,
    fontWeight: "700",
    color: COLORS.text,
  },
  description: {
    fontSize: 13,
    color: COLORS.textSecondary,
    lineHeight: 19,
  },
  details: {
    marginTop: 12,
    paddingTop: 12,
    borderTopWidth: 1,
    borderTopColor: COLORS.border,
    gap: 10,
  },
  detailBlock: {
    gap: 4,
  },
  detailHeading: {
    fontSize: 12,
    fontWeight: "700",
    color: COLORS.text,
    textTransform: "uppercase",
    letterSpacing: 0.4,
  },
  detailText: {
    fontSize: 13,
    color: COLORS.textSecondary,
    lineHeight: 19,
  },
  codeBox: {
    backgroundColor: COLORS.codeBg,
    borderRadius: 8,
    padding: 10,
  },
  fixedCodeBox: {
    borderWidth: 1,
    borderColor: "#065F46",
  },
  codeText: {
    fontFamily: MONO_FONT,
    fontSize: 12,
    color: COLORS.codeText,
    lineHeight: 17,
  },
  footer: {
    marginTop: 10,
    paddingTop: 10,
    borderTopWidth: 1,
    borderTopColor: COLORS.surfaceAlt,
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
  },
  expandBtn: {
    paddingVertical: 4,
  },
  expandText: {
    fontSize: 12,
    fontWeight: "600",
    color: COLORS.textMuted,
  },
  resolveBtn: {
    flexDirection: "row",
    alignItems: "center",
    gap: 5,
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 8,
    backgroundColor: COLORS.primarySoft,
  },
  resolveBtnDone: {
    backgroundColor: COLORS.emeraldSoft,
  },
  resolveText: {
    fontSize: 12,
    fontWeight: "600",
    color: COLORS.primary,
  },
});
