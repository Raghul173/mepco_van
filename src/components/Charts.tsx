import React from 'react';
import { StyleSheet, Text, View } from 'react-native';
import Svg, { Rect } from 'react-native-svg';
import { useTheme } from '../context/ThemeContext';
import { formatINR } from '../utils/formatters';

export function RevenueBarChart({
  data,
}: {
  data: { month: string; label: string; collected: number; billed: number }[];
}) {
  const { colors } = useTheme();
  const maxVal = Math.max(
    1,
    ...data.map((d) => Math.max(d.collected, d.billed))
  );

  return (
    <View>
      <View style={styles.legendRow}>
        <View style={styles.legendItem}>
          <View style={[styles.dot, { backgroundColor: colors.secondary }]} />
          <Text style={[styles.legendText, { color: colors.textMuted }]}>Billed</Text>
        </View>
        <View style={styles.legendItem}>
          <View style={[styles.dot, { backgroundColor: colors.primary }]} />
          <Text style={[styles.legendText, { color: colors.textMuted }]}>Collected</Text>
        </View>
      </View>

      <View style={styles.barsContainer}>
        {data.map((item) => {
          const billedH = Math.max(6, Math.round((item.billed / maxVal) * 86));
          const collectedH = Math.max(6, Math.round((item.collected / maxVal) * 86));
          return (
            <View key={item.month} style={styles.barGroup}>
              <Text style={[styles.barValue, { color: colors.text }]}>
                {formatINR(item.collected)}
              </Text>
              <Svg width={44} height={92}>
                <Rect
                  x={4}
                  y={92 - billedH}
                  width={15}
                  height={billedH}
                  rx={7}
                  fill={colors.secondary}
                  opacity={0.45}
                />
                <Rect
                  x={23}
                  y={92 - collectedH}
                  width={15}
                  height={collectedH}
                  rx={7}
                  fill={colors.primary}
                />
              </Svg>
              <Text style={[styles.barLabel, { color: colors.textMuted }]}>
                {item.label}
              </Text>
            </View>
          );
        })}
      </View>
    </View>
  );
}

export function CapacityMeter({
  occupied,
  total,
  label,
}: {
  occupied: number;
  total: number;
  label?: string;
}) {
  const { colors } = useTheme();
  const ratio = total > 0 ? Math.min(1, occupied / total) : 0;
  const pct = Math.round(ratio * 100);
  const barColor =
    pct >= 95 ? colors.danger : pct >= 75 ? colors.warning : colors.accent;

  return (
    <View>
      <View style={styles.meterHeader}>
        <Text style={[styles.meterLabel, { color: colors.text }]}>
          {label ?? 'Van Seat Occupancy'}
        </Text>
        <Text style={[styles.meterValue, { color: barColor }]}>
          {occupied}/{total} ({pct}%)
        </Text>
      </View>
      <View style={[styles.track, { backgroundColor: colors.cardAlt }]}>
        <View
          style={[
            styles.fill,
            { width: `${pct}%`, backgroundColor: barColor },
          ]}
        />
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  legendRow: {
    flexDirection: 'row',
    gap: 16,
    marginBottom: 8,
  },
  legendItem: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  dot: {
    width: 10,
    height: 10,
    borderRadius: 5,
  },
  legendText: {
    fontSize: 12,
    fontWeight: '600',
  },
  barsContainer: {
    flexDirection: 'row',
    justifyContent: 'space-around',
    alignItems: 'flex-end',
    paddingTop: 8,
  },
  barGroup: {
    alignItems: 'center',
    gap: 4,
  },
  barValue: {
    fontSize: 11,
    fontWeight: '700',
  },
  barLabel: {
    fontSize: 12,
    fontWeight: '600',
  },
  meterHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    marginBottom: 6,
  },
  meterLabel: {
    fontSize: 13,
    fontWeight: '600',
  },
  meterValue: {
    fontSize: 13,
    fontWeight: '700',
  },
  track: {
    height: 10,
    borderRadius: 999,
    overflow: 'hidden',
  },
  fill: {
    height: '100%',
    borderRadius: 999,
  },
});
