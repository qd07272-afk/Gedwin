import React from 'react';
import { StyleSheet, Text, View } from 'react-native';
import Svg, { Circle } from 'react-native-svg';
import { CategoryBreakdownItem } from '@/types/domain';
import { AppThemeTokens } from '@/theme/tokens';
import { formatCompactVnd } from '@/utils/currency';

interface DonutChartSvgProps {
  items: readonly CategoryBreakdownItem[];
  totalVnd: number;
  theme: AppThemeTokens;
}

export function DonutChartSvg({ items, totalVnd, theme }: DonutChartSvgProps) {
  const size = 140;
  const strokeWidth = 20;
  const radius = (size - strokeWidth) / 2;
  const circumference = 2 * Math.PI * radius;

  let cumulativePercent = 0;

  return (
    <View style={styles.wrap}>
      <Svg width={size} height={size}>
        <Circle
          cx={size / 2}
          cy={size / 2}
          r={radius}
          stroke={theme.bgSubtle}
          strokeWidth={strokeWidth}
          fill="none"
        />
        {totalVnd > 0 &&
          items.map((item) => {
            const fraction = item.totalVnd / totalVnd;
            const dashLength = fraction * circumference;
            const rotation = cumulativePercent * 360 - 90;
            cumulativePercent += fraction;

            return (
              <Circle
                key={item.categoryId}
                cx={size / 2}
                cy={size / 2}
                r={radius}
                stroke={item.colorHex}
                strokeWidth={strokeWidth}
                strokeDasharray={`${dashLength} ${circumference}`}
                fill="none"
                transform={`rotate(${rotation} ${size / 2} ${size / 2})`}
              />
            );
          })}
      </Svg>
      <View style={styles.centerLabel}>
        <Text style={[styles.centerSub, { color: theme.textSecondary }]}>Tổng chi</Text>
        <Text style={[styles.centerVal, { color: theme.textPrimary }]}>
          {formatCompactVnd(totalVnd)}
        </Text>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { width: 140, height: 140, justifyContent: 'center', alignItems: 'center' },
  centerLabel: { position: 'absolute', alignItems: 'center' },
  centerSub: { fontSize: 11, fontWeight: '500' },
  centerVal: { fontSize: 16, fontWeight: '700', fontVariant: ['tabular-nums'] },
});
