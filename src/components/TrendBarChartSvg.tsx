import React from 'react';
import { StyleSheet, Text, View } from 'react-native';
import Svg, { Rect } from 'react-native-svg';
import { TrendBucket } from '@/types/domain';
import { AppThemeTokens } from '@/theme/tokens';
import { formatCompactVnd } from '@/utils/currency';

interface TrendBarChartSvgProps {
  buckets: readonly TrendBucket[];
  theme: AppThemeTokens;
}

export function TrendBarChartSvg({ buckets, theme }: TrendBarChartSvgProps) {
  const maxVal = Math.max(1, ...buckets.map((b) => b.expenseVnd));
  const chartHeight = 110;
  const barWidth = 20;
  const gap = 18;
  const totalWidth = Math.max(240, buckets.length * (barWidth + gap));

  return (
    <View style={styles.container}>
      <Svg width="100%" height={chartHeight} viewBox={`0 0 ${totalWidth} ${chartHeight}`}>
        {buckets.map((b, idx) => {
          const h = Math.max(4, Math.round((b.expenseVnd / maxVal) * (chartHeight - 16)));
          const x = idx * (barWidth + gap) + gap / 2;
          const y = chartHeight - h;
          return (
            <Rect
              key={b.label}
              x={x}
              y={y}
              width={barWidth}
              height={h}
              rx={6}
              fill={b.expenseVnd > 0 ? theme.expense : theme.bgSubtle}
            />
          );
        })}
      </Svg>
      <View style={styles.labelsRow}>
        {buckets.map((b) => (
          <View key={b.label} style={styles.labelItem}>
            <Text style={[styles.bucketLabel, { color: theme.textSecondary }]}>{b.label}</Text>
            <Text style={[styles.bucketVal, { color: theme.textMuted }]}>
              {b.expenseVnd > 0 ? formatCompactVnd(b.expenseVnd) : '-'}
            </Text>
          </View>
        ))}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { width: '100%', paddingTop: 8 },
  labelsRow: { flexDirection: 'row', justifyContent: 'space-around', marginTop: 6 },
  labelItem: { alignItems: 'center' },
  bucketLabel: { fontSize: 12, fontWeight: '600' },
  bucketVal: { fontSize: 10, fontVariant: ['tabular-nums'] },
});
