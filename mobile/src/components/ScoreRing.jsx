import React from "react";
import { StyleSheet, Text, View } from "react-native";
import Svg, { Circle } from "react-native-svg";

import { COLORS } from "../theme/theme";
import { getScoreTone } from "../utils/formatters";

export default function ScoreRing({ score = 0, label = "Quality", size = 84 }) {
  const numericScore = Math.max(0, Math.min(100, Number(score) || 0));
  const tone = getScoreTone(numericScore);
  const strokeWidth = 7;
  const radius = (size - strokeWidth) / 2;
  const circumference = 2 * Math.PI * radius;
  const strokeDashoffset =
    circumference - (numericScore / 100) * circumference;

  return (
    <View style={styles.wrapper}>
      <View style={[styles.svgBox, { width: size, height: size }]}>
        <Svg width={size} height={size}>
          <Circle
            cx={size / 2}
            cy={size / 2}
            r={radius}
            stroke={COLORS.surfaceAlt}
            strokeWidth={strokeWidth}
            fill="none"
          />
          <Circle
            cx={size / 2}
            cy={size / 2}
            r={radius}
            stroke={tone.stroke}
            strokeWidth={strokeWidth}
            strokeDasharray={`${circumference} ${circumference}`}
            strokeDashoffset={strokeDashoffset}
            strokeLinecap="round"
            fill="none"
            transform={`rotate(-90 ${size / 2} ${size / 2})`}
          />
        </Svg>
        <View style={styles.centerLabel}>
          <Text style={[styles.scoreValue, { color: tone.text }]}>
            {Math.round(numericScore)}
          </Text>
        </View>
      </View>
      <Text style={styles.caption} numberOfLines={1}>
        {label}
      </Text>
    </View>
  );
}

const styles = StyleSheet.create({
  wrapper: {
    alignItems: "center",
    gap: 6,
  },
  svgBox: {
    position: "relative",
    alignItems: "center",
    justifyContent: "center",
  },
  centerLabel: {
    position: "absolute",
    alignItems: "center",
    justifyContent: "center",
  },
  scoreValue: {
    fontSize: 20,
    fontWeight: "800",
  },
  caption: {
    fontSize: 12,
    fontWeight: "600",
    color: COLORS.textSecondary,
  },
});
