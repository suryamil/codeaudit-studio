import React, { useState } from "react";
import { StyleSheet, Text, View } from "react-native";
import Svg, {
  Circle,
  Line,
  Polyline,
  Text as SvgText,
} from "react-native-svg";

import { COLORS, SHADOW_CARD } from "../theme/theme";

export default function TrendChartCard({ qualityTrend = [] }) {
  const [chartWidth, setChartWidth] = useState(290);
  const height = 160;
  const padLeft = 28;
  const padRight = 14;
  const padTop = 14;
  const padBottom = 26;

  if (!qualityTrend.length) {
    return null;
  }

  const plotWidth = Math.max(120, chartWidth - padLeft - padRight);
  const plotHeight = height - padTop - padBottom;
  const count = qualityTrend.length;

  const mapPoint = (idx, value) => {
    const x =
      count === 1
        ? padLeft + plotWidth / 2
        : padLeft + (idx / (count - 1)) * plotWidth;
    const clamped = Math.max(0, Math.min(100, Number(value) || 0));
    const y = padTop + (1 - clamped / 100) * plotHeight;
    return { x, y };
  };

  const qualityPoints = qualityTrend
    .map((item, idx) => {
      const p = mapPoint(idx, item.quality);
      return `${p.x.toFixed(1)},${p.y.toFixed(1)}`;
    })
    .join(" ");

  const securityPoints = qualityTrend
    .map((item, idx) => {
      const p = mapPoint(idx, item.security);
      return `${p.x.toFixed(1)},${p.y.toFixed(1)}`;
    })
    .join(" ");

  return (
    <View
      style={styles.card}
      onLayout={(e) => {
        const w = e.nativeEvent.layout.width - 28;
        if (w > 120) setChartWidth(w);
      }}
    >
      <View style={styles.header}>
        <View>
          <Text style={styles.title}>Quality & Security Trend</Text>
          <Text style={styles.subtitle}>
            Recent {qualityTrend.length} completed audits
          </Text>
        </View>
        <View style={styles.legendRow}>
          <View style={styles.legendItem}>
            <View style={[styles.dot, { backgroundColor: COLORS.primary }]} />
            <Text style={styles.legendText}>Quality</Text>
          </View>
          <View style={styles.legendItem}>
            <View style={[styles.dot, { backgroundColor: COLORS.emerald }]} />
            <Text style={styles.legendText}>Security</Text>
          </View>
        </View>
      </View>

      <Svg width={chartWidth} height={height}>
        {[0, 50, 100].map((tick) => {
          const y = padTop + (1 - tick / 100) * plotHeight;
          return (
            <React.Fragment key={tick}>
              <Line
                x1={padLeft}
                y1={y}
                x2={chartWidth - padRight}
                y2={y}
                stroke={COLORS.border}
                strokeDasharray="3,3"
                strokeWidth={1}
              />
              <SvgText
                x={2}
                y={y + 3}
                fontSize={10}
                fill={COLORS.textMuted}
              >
                {tick}
              </SvgText>
            </React.Fragment>
          );
        })}

        {count > 1 ? (
          <>
            <Polyline
              fill="none"
              stroke={COLORS.emerald}
              strokeWidth={2}
              strokeDasharray="4,3"
              points={securityPoints}
            />
            <Polyline
              fill="none"
              stroke={COLORS.primary}
              strokeWidth={2.5}
              points={qualityPoints}
            />
          </>
        ) : null}

        {qualityTrend.map((item, idx) => {
          const qp = mapPoint(idx, item.quality);
          const sp = mapPoint(idx, item.security);
          const showLabel =
            idx === 0 ||
            idx === count - 1 ||
            (count <= 6) ||
            idx % Math.ceil(count / 4) === 0;
          return (
            <React.Fragment key={`${item.id}-${idx}`}>
              <Circle cx={sp.x} cy={sp.y} r={3} fill={COLORS.emerald} />
              <Circle cx={qp.x} cy={qp.y} r={3.5} fill={COLORS.primary} />
              {showLabel ? (
                <SvgText
                  x={qp.x}
                  y={height - 6}
                  fontSize={9}
                  fill={COLORS.textMuted}
                  textAnchor="middle"
                >
                  {item.date || `#${idx + 1}`}
                </SvgText>
              ) : null}
            </React.Fragment>
          );
        })}
      </Svg>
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
    ...SHADOW_CARD,
  },
  header: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "flex-start",
    marginBottom: 8,
    gap: 8,
  },
  title: {
    fontSize: 15,
    fontWeight: "700",
    color: COLORS.text,
  },
  subtitle: {
    fontSize: 12,
    color: COLORS.textMuted,
    marginTop: 2,
  },
  legendRow: {
    flexDirection: "row",
    gap: 10,
  },
  legendItem: {
    flexDirection: "row",
    alignItems: "center",
    gap: 4,
  },
  dot: {
    width: 8,
    height: 8,
    borderRadius: 4,
  },
  legendText: {
    fontSize: 11,
    color: COLORS.textSecondary,
    fontWeight: "600",
  },
});
