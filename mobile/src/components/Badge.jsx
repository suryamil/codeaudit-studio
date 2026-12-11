import React from "react";
import { StyleSheet, Text, View } from "react-native";

import { COLORS } from "../theme/theme";

export default function Badge({
  label,
  textColor = COLORS.textSecondary,
  bgColor = COLORS.surfaceAlt,
  borderColor = COLORS.border,
  style,
}) {
  return (
    <View
      style={[
        styles.badge,
        { backgroundColor: bgColor, borderColor: borderColor },
        style,
      ]}
    >
      <Text style={[styles.text, { color: textColor }]} numberOfLines={1}>
        {label}
      </Text>
    </View>
  );
}

const styles = StyleSheet.create({
  badge: {
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 999,
    borderWidth: 1,
    alignSelf: "flex-start",
  },
  text: {
    fontSize: 11,
    fontWeight: "600",
  },
});
