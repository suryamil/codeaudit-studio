import { Ionicons } from "@expo/vector-icons";
import React from "react";
import { StyleSheet, Text, TouchableOpacity, View } from "react-native";

import { COLORS } from "../theme/theme";

const TONE_MAP = {
  error: {
    bg: COLORS.roseSoft,
    border: COLORS.roseBorder,
    text: COLORS.rose,
    icon: "alert-circle",
  },
  success: {
    bg: COLORS.emeraldSoft,
    border: COLORS.emeraldBorder,
    text: COLORS.emerald,
    icon: "checkmark-circle",
  },
  warning: {
    bg: COLORS.amberSoft,
    border: COLORS.amberBorder,
    text: COLORS.amber,
    icon: "warning",
  },
  info: {
    bg: COLORS.primarySoft,
    border: COLORS.primaryBorder,
    text: COLORS.primary,
    icon: "information-circle",
  },
};

export default function AlertBanner({
  tone = "error",
  title,
  message,
  onDismiss,
  style,
}) {
  if (!message) return null;
  const theme = TONE_MAP[tone] || TONE_MAP.info;

  return (
    <View
      style={[
        styles.container,
        { backgroundColor: theme.bg, borderColor: theme.border },
        style,
      ]}
    >
      <Ionicons
        name={theme.icon}
        size={18}
        color={theme.text}
        style={styles.icon}
      />
      <View style={styles.content}>
        {title ? (
          <Text style={[styles.title, { color: theme.text }]}>{title}</Text>
        ) : null}
        <Text style={[styles.message, { color: theme.text }]}>{message}</Text>
      </View>
      {onDismiss ? (
        <TouchableOpacity
          onPress={onDismiss}
          hitSlop={{ top: 8, right: 8, bottom: 8, left: 8 }}
        >
          <Ionicons name="close" size={18} color={theme.text} />
        </TouchableOpacity>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flexDirection: "row",
    alignItems: "flex-start",
    padding: 12,
    borderRadius: 12,
    borderWidth: 1,
    gap: 10,
  },
  icon: {
    marginTop: 1,
  },
  content: {
    flex: 1,
  },
  title: {
    fontSize: 13,
    fontWeight: "700",
    marginBottom: 2,
  },
  message: {
    fontSize: 13,
    lineHeight: 18,
  },
});
